import {
    type ActiveWeb,
    type City,
    type CityIndex,
    type Vec3,
} from '@guess-my-move/swing'
import {
    BoxGeometry,
    CanvasTexture,
    Color,
    CylinderGeometry,
    DoubleSide,
    Group,
    InstancedMesh,
    MeshBasicMaterial,
    Mesh,
    Object3D,
    RepeatWrapping,
    SphereGeometry,
    SRGBColorSpace,
    TorusGeometry,
    Vector3,
    type PerspectiveCamera,
} from 'three'

const DECORATION_RANGE = 220
const SECTOR_SIZE = 140

export const BLUE_HOUR = {
    horizon: '#ae7695',
    fog: '#756787',
    pavement: '#353543',
    sidewalk: '#5b5761',
    asphalt: '#222938',
    markings: '#c4a873',
    roof: '#a4aacb',
} as const

export function blueHourFacadeMaterial(): MeshBasicMaterial {
    const stone = facadeTexture(false)
    let glass: CanvasTexture
    try {
        glass = facadeTexture(true)
    } catch (error) {
        stone.dispose()
        throw error
    }
    const material = new MeshBasicMaterial({
        map: stone,
        vertexColors: true,
        side: DoubleSide,
    })
    material.onBeforeCompile = (shader) => {
        shader.uniforms.glassFacade = { value: glass }
        shader.vertexShader = shader.vertexShader
            .replace(
                '#include <common>',
                '#include <common>\nattribute float facadeStyle;\nvarying float vFacadeStyle;',
            )
            .replace(
                '#include <begin_vertex>',
                '#include <begin_vertex>\nvFacadeStyle = facadeStyle;',
            )
        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                '#include <common>\nuniform sampler2D glassFacade;\nvarying float vFacadeStyle;',
            )
            .replace(
                '#include <map_fragment>',
                `
                vec4 facade = vFacadeStyle > 0.5
                    ? texture2D(glassFacade, vMapUv) : texture2D(map, vMapUv);
                diffuseColor *= facade;
            `,
            )
            .replace(
                '#include <color_fragment>',
                'diffuseColor.rgb *= mix(vec3(0.70), vColor.rgb, 0.44);',
            )
    }
    material.addEventListener('dispose', () => {
        stone.dispose()
        glass.dispose()
    })
    return material
}

function surface(width: number, height: number) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas 2D indisponível.')
    return { canvas, context }
}

function textureOf(canvas: HTMLCanvasElement) {
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    return texture
}

function randomSequence(seed: number) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed / 4_294_967_296
    }
}

function facadeTexture(glass: boolean) {
    const { canvas, context } = surface(512, 512)
    const random = randomSequence(glass ? 260 : 901)
    const cell = 64

    for (let row = 0; row < 8; row++) {
        for (let column = 0; column < 8; column++) {
            const x = column * cell
            const y = row * cell
            context.save()
            context.translate(x, y)
            context.scale(0.5, 0.5)
            const lit = random() < (glass ? 0.46 : 0.52)
            const partition = glass ? 7 : 24
            const left = partition
            const top = glass ? 16 : 20
            const width = 128 - 2 * partition
            const height = glass ? 94 : 86
            const trim = context.createLinearGradient(0, 0, 128, 128)
            trim.addColorStop(0, glass ? '#344559' : '#b3a69a')
            trim.addColorStop(0.66, glass ? '#283949' : '#857a76')
            trim.addColorStop(1, glass ? '#1a2637' : '#605b62')
            context.fillStyle = trim
            context.fillRect(0, 0, 128, 128)
            context.fillStyle = glass ? '#52657c' : '#d3b9a1'
            context.fillRect(0, 2, 128, glass ? 2 : 5)
            context.fillStyle = glass ? '#202b3e' : '#625355'
            context.fillRect(2, 8, glass ? 3 : 2, 119)
            context.fillRect(left - 3, top - 3, width + 6, height + 7)
            const pane = context.createLinearGradient(
                left,
                top,
                left + width * 0.7,
                top + height,
            )
            pane.addColorStop(0, lit ? '#ffdb93' : '#20334d')
            pane.addColorStop(0.35, lit ? '#cb8e55' : '#293e62')
            pane.addColorStop(0.78, lit ? '#604145' : '#142338')
            pane.addColorStop(1, lit ? '#df9b55' : '#314160')
            context.fillStyle = pane
            context.fillRect(left, top, width, height)
            if (lit) {
                const glow = context.createRadialGradient(
                    left + width * 0.6,
                    top + height * 0.23,
                    2,
                    left + width * 0.6,
                    top + height * 0.23,
                    width * 0.8,
                )
                glow.addColorStop(0, '#fff6c4de')
                glow.addColorStop(1, '#ffb56800')
                context.fillStyle = glow
                context.fillRect(left, top, width, height)
                context.fillStyle = '#fff0c599'
                context.fillRect(left + 7, top + 10, width - 14, 4)
                context.fillStyle = '#312a3766'
                for (let desk = 0; desk < 3; desk++)
                    context.fillRect(
                        left + 8 + (desk * (width - 14)) / 3,
                        top + height - 18 - random() * 12,
                        width / 6,
                        23,
                    )
            }
            context.fillStyle = glass ? '#19283e' : '#413840'
            context.fillRect(left + width * 0.46, top, glass ? 2 : 4, height)
            context.fillRect(left, top + height * 0.55, width, 2)
            context.fillStyle = glass ? '#68829b' : '#bba38d'
            context.fillRect(
                left - (glass ? 0 : 6),
                top + height,
                width + (glass ? 0 : 12),
                3,
            )
            context.restore()
        }
    }

    if (!glass) {
        for (let dot = 0; dot < 2400; dot++) {
            context.fillStyle = dot % 2 ? '#ffffff17' : '#24172618'
            context.fillRect(
                random() * 512,
                random() * 512,
                1 + random() * 2,
                1,
            )
        }
    }
    const texture = textureOf(canvas)
    texture.wrapS = RepeatWrapping
    texture.wrapT = RepeatWrapping
    texture.repeat.set(0.125, 0.125)
    texture.anisotropy = 4
    return texture
}

/** Equirectangular, deterministic clouds baked once. The sky never changes over time. */
export function blueHourSky() {
    const { canvas, context } = surface(768, 384)
    const ramp = context.createLinearGradient(0, 0, 0, canvas.height)
    for (const [offset, color] of [
        [0, '#0a1537'],
        [0.26, '#173372'],
        [0.43, '#3d518b'],
        [0.49, '#9e7299'],
        [0.51, '#cb8e96'],
        [0.58, '#535778'],
        [1, '#343e60'],
    ] as const)
        ramp.addColorStop(offset, color)
    context.fillStyle = ramp
    context.fillRect(0, 0, canvas.width, canvas.height)

    const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
    for (let y = 78; y < 187; y++) {
        const envelope = Math.sin(((y - 78) / 109) * Math.PI)
        for (let x = 0; x < canvas.width; x++) {
            const angle = (x * Math.PI * 2) / canvas.width
            const wave =
                Math.sin(angle * 5 + Math.sin(y * 0.12) * 1.7) +
                0.6 * Math.sin(angle * 13 + y * 0.122) +
                0.35 * Math.sin(angle * 29 - y * 0.19)
            const shade =
                Math.max(0, 0.33 + wave * 0.26) *
                envelope *
                (0.34 + 0.35 * Math.sin(y * 0.25 + Math.cos(angle * 7)))
            const offset = (y * canvas.width + x) * 4
            for (let channel = 0; channel < 3; channel++) {
                const index = offset + channel
                pixels.data[index] = Math.round(
                    (pixels.data[index] ?? 0) * (1 - shade),
                )
            }
        }
    }
    context.putImageData(pixels, 0, 0)
    return textureOf(canvas)
}

interface Placement {
    x: number
    z: number
    angle: number
    tree: boolean
}

function streetPlacements(
    city: City,
    index: CityIndex,
): Map<string, Placement[]> {
    const sectors = new Map<string, Placement[]>()
    const previous: Placement[] = []
    for (const [id, { line, width }] of city.roads.entries()) {
        if (width < 8) continue
        for (let i = 0; i + 3 < line.length; i += 2) {
            const ax = line[i] ?? 0,
                az = line[i + 1] ?? 0
            const dx = (line[i + 2] ?? ax) - ax,
                dz = (line[i + 3] ?? az) - az
            const length = Math.hypot(dx, dz)
            if (length < 30) continue
            for (let d = 15; d < length - 12; d += 21) {
                const tree = (id + i + Math.floor(d)) % 4 !== 0
                const side = (id + i + Math.floor(d)) % 3 === 1 ? -1 : 1
                const offset = (width / 2 + (tree ? 1.6 : -1.6)) * side
                const x = ax + (dx * d - dz * offset) / length
                const z = az + (dz * d + dx * offset) / length
                if (
                    index.clearance(x, z, 3) < 2.5 ||
                    previous.some(
                        (point) =>
                            Math.abs(point.x - x) < 9 &&
                            Math.abs(point.z - z) < 9,
                    )
                )
                    continue
                const point = { x, z, angle: Math.atan2(dx, dz), tree }
                const key = `${Math.floor(x / SECTOR_SIZE)},${Math.floor(z / SECTOR_SIZE)}`
                const sector = sectors.get(key)
                if (sector) sector.push(point)
                else sectors.set(key, [point])
                previous.push(point)
            }
        }
    }
    return sectors
}

export function blueHourStreetDetails(city: City, index: CityIndex) {
    const group = new Group()
    const sectors: { group: Group; x: number; z: number }[] = []
    const canopy = new SphereGeometry(1, 7, 5)
    const trunk = new CylinderGeometry(0.17, 0.23, 3.1, 5)
    const car = new BoxGeometry(1, 1, 1)
    const plant = new MeshBasicMaterial({ color: '#375647' })
    const wood = new MeshBasicMaterial({ color: '#4b3635' })
    const paint = new MeshBasicMaterial({ color: '#a4aab4' })
    const window = new MeshBasicMaterial({ color: '#495b7c' })
    const transform = new Object3D()
    const tint = new Color()
    for (const points of streetPlacements(city, index).values()) {
        const sector = new Group()
        sector.visible = false
        const x =
            points.reduce((sum, point) => sum + point.x, 0) / points.length
        const z =
            points.reduce((sum, point) => sum + point.z, 0) / points.length
        sectors.push({ group: sector, x, z })
        group.add(sector)
        const trees = points.filter((point) => point.tree)
        const cars = points.filter((point) => !point.tree).slice(0, 3)
        function batch(
            positions: Placement[],
            geometry: BoxGeometry | CylinderGeometry | SphereGeometry,
            material: MeshBasicMaterial,
            y: number,
            scale: readonly [number, number, number],
        ) {
            if (!positions.length) return
            const mesh = new InstancedMesh(geometry, material, positions.length)
            positions.forEach((point, id) => {
                transform.position.set(point.x, y, point.z)
                transform.rotation.y = point.angle
                transform.scale.set(...scale)
                transform.updateMatrix()
                mesh.setMatrixAt(id, transform.matrix)
                if (material === plant)
                    mesh.setColorAt(
                        id,
                        tint.set(id % 2 ? '#f5dda2' : '#bbd8bb'),
                    )
                if (material === paint)
                    mesh.setColorAt(
                        id,
                        tint.set(id % 2 ? '#8b6f77' : '#e3cfbd'),
                    )
            })
            mesh.computeBoundingSphere()
            sector.add(mesh)
        }
        batch(trees, trunk, wood, 1.55, [1, 1, 1])
        batch(trees, canopy, plant, 3.75, [2.15, 2.35, 2.1])
        batch(cars, car, paint, 0.62, [1.85, 0.78, 4.3])
        batch(cars, car, window, 1.13, [1.63, 0.52, 2.36])
    }
    return {
        group,
        update(position: Vec3) {
            for (const sector of sectors) {
                const distance = Math.hypot(
                    position.x - sector.x,
                    position.z - sector.z,
                    position.y,
                )
                sector.group.visible =
                    distance <
                    DECORATION_RANGE + (sector.group.visible ? 25 : 0)
            }
        },
        dispose() {
            group.traverse((object) => {
                if (object instanceof InstancedMesh) object.dispose()
            })
            for (const resource of [
                canopy,
                trunk,
                car,
                plant,
                wood,
                paint,
                window,
            ])
                resource.dispose()
        },
    }
}

export function blueHourWebFeedback() {
    const group = new Group()
    const swinging = new MeshBasicMaterial({ color: '#bdccfa', fog: false })
    const pulling = new MeshBasicMaterial({ color: '#edf5ff', fog: false })
    const geometry = new TorusGeometry(1, 0.1, 5, 16)
    const material = new MeshBasicMaterial({
        color: '#ffdfa2',
        fog: false,
        depthWrite: false,
    })
    const endpoints = Array.from({ length: 3 }, () => {
        const marker = new Mesh(geometry, material)
        marker.visible = false
        group.add(marker)
        return { marker, previous: new Vector3(), launched: -Infinity }
    })

    return {
        group,
        swinging,
        pulling,
        update(
            slot: number,
            web: ActiveWeb | undefined,
            camera: PerspectiveCamera,
            time: number,
        ) {
            const { marker } = endpoints[slot]
            const endpoint = endpoints[slot]
            marker.visible = false
            if (!web || web.virtual) {
                endpoint.launched = -Infinity
                return
            }
            const { x, y, z } = web.anchor
            if (
                endpoint.launched === -Infinity ||
                endpoint.previous.x !== x ||
                endpoint.previous.y !== y ||
                endpoint.previous.z !== z
            ) {
                endpoint.previous.set(x, y, z)
                endpoint.launched = time
            }
            const pulse = (time - endpoint.launched) / 360
            if (pulse < 1) {
                marker.visible = true
                marker.position
                    .copy(endpoint.previous)
                    .lerp(camera.position, 0.001)
                marker.quaternion.copy(camera.quaternion)
                marker.scale.setScalar(0.35 + pulse * 0.7)
            }
        },
        dispose() {
            for (const resource of [swinging, pulling, geometry, material])
                resource.dispose()
        },
    }
}
