import { type Body, type Competitor, type Vec } from '@guess-my-move/marbles'

import { MarbleGroundEffects } from './marbleGroundEffects.js'

type Rotation = readonly [x: number, y: number, z: number, w: number]

interface RollingBody {
    body: Body
    lastMark: Vec
    orientation?: Rotation
    sprite?: {
        source: CanvasImageSource
        orientation: Rotation
        canvas: HTMLCanvasElement
    }
}

const MIN_CONTACT_DISTANCE = 9
const SPRITE_SIZE = 36

/** Rotação ao longo do chão sob câmera ortográfica, com os eixos x/y da tela. */
function roll(
    previous: Rotation = [0, 0, 0, 1],
    dx: number,
    dy: number,
    radius: number,
): Rotation {
    const distance = Math.hypot(dx, dy)
    const halfAngle = distance / (2 * radius)
    const scale = Math.sin(halfAngle) / distance
    const x = -dy * scale
    const y = dx * scale
    const w = Math.cos(halfAngle)
    const [px, py, pz, pw] = previous
    const next = [
        w * px + x * pw + y * pz,
        w * py + y * pw - x * pz,
        w * pz + x * py - y * px,
        w * pw - x * px - y * py,
    ] as const
    const length = Math.hypot(...next)
    return [
        next[0] / length,
        next[1] / length,
        next[2] / length,
        next[3] / length,
    ]
}

function layer(readback = false) {
    const canvas = document.createElement('canvas')
    canvas.width = SPRITE_SIZE
    canvas.height = SPRITE_SIZE
    const context = canvas.getContext('2d', { willReadFrequently: readback })
    if (!context) throw new Error('Canvas 2D indisponível')
    return { canvas, context }
}

const samples = new WeakMap<CanvasImageSource, Uint8ClampedArray>()
let sampler: ReturnType<typeof layer> | undefined

function sample(source: CanvasImageSource): Uint8ClampedArray {
    const cached = samples.get(source)
    if (cached) return cached
    sampler ??= layer(true)
    const { context } = sampler
    context.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE)
    context.drawImage(source, 0, 0, SPRITE_SIZE, SPRITE_SIZE)
    const data = context.getImageData(0, 0, SPRITE_SIZE, SPRITE_SIZE).data
    samples.set(source, data)
    return data
}

const surface = Array.from({ length: SPRITE_SIZE ** 2 }, (_, i) => {
    const x = (((i % SPRITE_SIZE) + 0.5) * 2) / SPRITE_SIZE - 1
    const y = ((Math.floor(i / SPRITE_SIZE) + 0.5) * 2) / SPRITE_SIZE - 1
    const squared = x * x + y * y
    return squared < 1 ? { x, y, z: Math.sqrt(1 - squared) } : null
})

function raster(
    source: CanvasImageSource,
    orientation: Rotation,
    canvas?: HTMLCanvasElement,
) {
    const input = sample(source)
    const output = canvas
        ? { canvas, context: canvas.getContext('2d') }
        : layer()
    if (!output.context) return source
    const [x, y, z, w] = orientation
    // As duas primeiras linhas da rotação inversa projetam a textura sobre a esfera.
    const xx = 1 - 2 * (y * y + z * z)
    const xy = 2 * (x * y + z * w)
    const xz = 2 * (x * z - y * w)
    const yx = 2 * (x * y - z * w)
    const yy = 1 - 2 * (x * x + z * z)
    const yz = 2 * (y * z + x * w)
    const image = output.context.createImageData(SPRITE_SIZE, SPRITE_SIZE)
    surface.forEach((point, i) => {
        if (!point) return
        const u = xx * point.x + xy * point.y + xz * point.z
        const v = yx * point.x + yy * point.y + yz * point.z
        const inset = Math.min(1, 0.94 / Math.hypot(u, v))
        const sx = ((u * inset + 1) * SPRITE_SIZE) / 2 - 0.5
        const sy = ((v * inset + 1) * SPRITE_SIZE) / 2 - 0.5
        const left = Math.floor(sx)
        const top = Math.floor(sy)
        const tx = sx - left
        const ty = sy - top
        const from = (top * SPRITE_SIZE + left) * 4
        const stride = SPRITE_SIZE * 4
        const to = i * 4
        // O contorno permanece alinhado ao raio físico quando a textura gira.
        const light = 0.87 + 0.15 * point.z - 0.1 * (point.x + point.y)
        for (let channel = 0; channel < 3; channel++) {
            const offset = from + channel
            const a = input[offset] * (1 - tx) + input[offset + 4] * tx
            const b =
                input[offset + stride] * (1 - tx) +
                input[offset + stride + 4] * tx
            image.data[to + channel] = (a * (1 - ty) + b * ty) * light
        }
        image.data[to + 3] = input[to + 3]
    })
    output.context.putImageData(image, 0, 0)
    return output.canvas
}

/** Estado estritamente visual, atualizado pelos deslocamentos dos snapshots existentes. */
export class MarbleRolling {
    private key = ''
    private owner: Competitor | undefined
    private wasRolling = false
    private bodies: RollingBody[] = []
    private readonly ground = new MarbleGroundEffects()
    private previousField: readonly Body[] = []

    observe(
        key: string,
        field: readonly Body[],
        rolling: boolean,
        now: number,
        owner?: Competitor,
    ) {
        const continuous =
            key === this.key &&
            owner === this.owner &&
            this.bodies.length === field.length
        if (key !== this.key) this.ground.clear()
        const previousRolling = this.wasRolling
        if (
            continuous &&
            (rolling || previousRolling) &&
            this.previousField !== field
        ) {
            if (previousRolling) {
                this.ground.impacts(this.previousField, field, now)
            } else if (field[0]) {
                this.ground.launch(this.previousField[0], field[0], now)
            }
        }
        this.previousField = field
        this.key = key
        this.owner = owner
        this.wasRolling = rolling
        this.bodies = field.map((body, index) => {
            const previous = continuous ? this.bodies[index] : undefined
            if (!previous) return { body, lastMark: body.pos }
            const dx = body.pos.x - previous.body.pos.x
            const dy = body.pos.y - previous.body.pos.y
            const distance = Math.hypot(dx, dy)
            const moved = (rolling || previousRolling) && distance > 0.01
            if (!moved) return { ...previous, body }
            // Um salto de reconciliação não estende o rastro pelo tabuleiro.
            if (distance > body.radius * 6) return { body, lastMark: body.pos }
            const orientation = roll(previous.orientation, dx, dy, body.radius)
            const movedSinceMark = Math.hypot(
                body.pos.x - previous.lastMark.x,
                body.pos.y - previous.lastMark.y,
            )
            if (movedSinceMark < MIN_CONTACT_DISTANCE) {
                return { ...previous, body, orientation }
            }
            this.ground.trail(previous.lastMark, body, now)
            return {
                ...previous,
                body,
                lastMark: body.pos,
                orientation,
            }
        })
    }

    frame(index: number, source: CanvasImageSource): CanvasImageSource {
        const body = this.bodies[index]
        if (!body?.orientation) return source
        const sprite = body.sprite
        if (
            sprite?.orientation === body.orientation &&
            sprite.source === source
        )
            return sprite.canvas
        const canvas = raster(source, body.orientation, sprite?.canvas)
        if (canvas instanceof HTMLCanvasElement) {
            body.sprite = { source, orientation: body.orientation, canvas }
        }
        return canvas
    }

    hasContacts(now: number): boolean {
        return this.ground.hasVisibleEffects(now)
    }

    paintContacts(context: CanvasRenderingContext2D, now: number): void {
        this.ground.paint(context, now)
    }
}
