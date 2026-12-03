import { type Body, type Vec } from '@guess-my-move/marbles'

type Rotation = readonly [x: number, y: number, z: number, w: number]

interface Contact {
    from: Vec
    to: Vec
    born: number
}

interface RollingBody {
    position: Vec
    lastMark: Vec
    orientation?: Rotation
    sprite?: {
        source: CanvasImageSource
        orientation: Rotation
        canvas: HTMLCanvasElement
    }
}

const CONTACT_LIFETIME = 420
const MAX_CONTACTS = 42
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
    private wasRolling = false
    private bodies: RollingBody[] = []
    private contacts: Contact[] = []

    observe(
        key: string,
        field: readonly Body[],
        rolling: boolean,
        now: number,
    ) {
        this.expire(now)
        const continuous =
            key === this.key && this.bodies.length === field.length
        if (key !== this.key) this.contacts = []
        const previousRolling = this.wasRolling
        this.key = key
        this.wasRolling = rolling
        this.bodies = field.map((body, index) => {
            const previous = continuous ? this.bodies[index] : undefined
            if (!previous) return { position: body.pos, lastMark: body.pos }
            const dx = body.pos.x - previous.position.x
            const dy = body.pos.y - previous.position.y
            const distance = Math.hypot(dx, dy)
            const moved = (rolling || previousRolling) && distance > 0.01
            if (!moved) return { ...previous, position: body.pos }
            // Um salto de reconciliação não estende o rastro pelo tabuleiro.
            if (distance > body.radius * 6)
                return { position: body.pos, lastMark: body.pos }
            const orientation = roll(previous.orientation, dx, dy, body.radius)
            const movedSinceMark = Math.hypot(
                body.pos.x - previous.lastMark.x,
                body.pos.y - previous.lastMark.y,
            )
            if (movedSinceMark < MIN_CONTACT_DISTANCE) {
                return { ...previous, position: body.pos, orientation }
            }
            this.contacts.push({
                from: previous.lastMark,
                to: body.pos,
                born: now,
            })
            return {
                ...previous,
                position: body.pos,
                lastMark: body.pos,
                orientation,
            }
        })
        if (this.contacts.length > MAX_CONTACTS)
            this.contacts = this.contacts.slice(-MAX_CONTACTS)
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
        this.expire(now)
        return this.contacts.length > 0
    }

    paintContacts(context: CanvasRenderingContext2D, now: number): void {
        this.expire(now)
        if (!this.contacts.length) return
        context.save()
        context.lineCap = 'round'
        for (const { from, to, born } of this.contacts) {
            const strength = Math.max(0, 1 - (now - born) / CONTACT_LIFETIME)
            context.globalAlpha = strength * 0.36
            context.strokeStyle = '#59320e'
            context.lineWidth = 3
            context.beginPath()
            context.moveTo(from.x, from.y + 1)
            context.lineTo(to.x, to.y + 1)
            context.stroke()
            context.fillStyle = '#e1ab65'
            context.globalAlpha = strength * 0.4
            context.beginPath()
            const age = 1 - strength
            context.arc(
                from.x - age * 3,
                from.y + 2,
                1 + age * 2.5,
                0,
                Math.PI * 2,
            )
            context.fill()
        }
        context.restore()
    }

    private expire(now: number): void {
        while (
            this.contacts[0] &&
            now - this.contacts[0].born >= CONTACT_LIFETIME
        ) {
            this.contacts.shift()
        }
    }
}
