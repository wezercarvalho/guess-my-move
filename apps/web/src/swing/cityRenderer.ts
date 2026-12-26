import { createOnlineScene } from './onlineScene.js'
import { type SwingRoomState } from '@guess-my-move/swing'
import {
    type City,
    DEFAULT_SWING,
    type SwingState,
    type Vec3,
    createCityIndex,
    forwardFromAngles,
} from '@guess-my-move/swing'
import {
    BackSide,
    BoxGeometry,
    TorusGeometry,
    BufferGeometry,
    CanvasTexture,
    Color,
    CylinderGeometry,
    DoubleSide,
    Float32BufferAttribute,
    Fog,
    Mesh,
    InstancedMesh,
    Object3D,
    MeshBasicMaterial,
    PerspectiveCamera,
    PlaneGeometry,
    Quaternion,
    RepeatWrapping,
    SRGBColorSpace,
    Scene,
    SphereGeometry,
    Uint32BufferAttribute,
    Vector3,
    WebGLRenderer,
} from 'three'

import { type MeshData, buildRoofs, buildWalls } from './cityGeometry.js'
import { CITY_ATMOSPHERE, roadPaintLayers } from './cityVisual.js'
// `import type` some do pacote: com `{ type … }` o módulo sob demanda viria junto do Clássico.
import type { BlueHourScene } from './blueHourDetail.js'
import { type ScreenPoint } from './reticle.js'
import { createStreetSigns } from './streetSignsView.js'
import { createSwingVisual, type SwingVisual } from './swingVisual.js'

/** O que a tela precisa do desenho 3D: tamanho, um quadro por estado e liberação. */
export interface SwingRenderer {
    resize(width: number, height: number): void
    render(state: SwingState): void
    setVisual?(visual: SwingVisual): Promise<boolean>
    setOnline?(room: SwingRoomState | null, playerId: string | null, dt: number): void
    /** Onde um ponto do mundo cai no quadro atual (0 a 1), ou `null` antes do primeiro desenho. */
    project?(point: Vec3): ScreenPoint | null
    dispose(): void
}

export type CreateSwingRenderer = (canvas: HTMLCanvasElement, city: City) => SwingRenderer

const FOV_STILL = 70
const FOV_FAST = 100
const MAX_SPEED = DEFAULT_SWING.maxSpeed
const HORIZON = new Color(0.93, 0.62, 0.4)
const ZENITH = new Color(0.1, 0.15, 0.33)
const MIDDLE = new Color(0.5, 0.46, 0.6)
const GROUND_PAD = 200
const GROUND_PIXELS = 2048

/** Gerador pseudoaleatório fixo: as janelas acesas são sempre as mesmas. */
function lcg(seed: number): () => number {
    let value = seed
    return () => {
        value = (value * 1664525 + 1013904223) % 4294967296
        return value / 4294967296
    }
}

function canvasOf(size: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas 2D indisponível neste navegador.')
    return { canvas, context }
}

/** Fachada procedural: painéis, molduras e janelas com variação determinística. */
function facadeTexture(): CanvasTexture {
    const { canvas, context } = canvasOf(256)
    const random = lcg(7)
    const gradient = context.createLinearGradient(0, 0, 256, 0)
    gradient.addColorStop(0, '#b8b2a8')
    gradient.addColorStop(0.5, '#e0dad0')
    gradient.addColorStop(1, '#aaa59d')
    context.fillStyle = gradient
    context.fillRect(0, 0, 256, 256)

    // Juntas discretas do revestimento; o tint por prédio continua vindo da geometria.
    context.strokeStyle = 'rgb(70 73 80 / 28%)'
    context.lineWidth = 1
    for (let x = 0; x <= 256; x += 64) {
        context.beginPath()
        context.moveTo(x, 0)
        context.lineTo(x, 256)
        context.stroke()
    }
    for (let row = 0; row < 8; row++) {
        for (let column = 0; column < 4; column++) {
            const x = column * 64 + 8
            const y = row * 32 + 5
            const lit = random() < 0.2
            context.fillStyle = '#171d27'
            context.fillRect(x, y, 48, 22)
            const glass = context.createLinearGradient(x, y, x + 48, y + 22)
            glass.addColorStop(0, lit ? '#ffce7a' : '#28384a')
            glass.addColorStop(0.52, lit ? '#e9a74c' : '#53718a')
            glass.addColorStop(0.56, lit ? '#b96d2f' : '#1c2838')
            glass.addColorStop(1, lit ? '#ffd997' : '#263a50')
            context.fillStyle = glass
            context.fillRect(x + 2, y + 2, 44, 18)
            context.strokeStyle = 'rgb(230 235 240 / 28%)'
            context.strokeRect(x + 2.5, y + 2.5, 43, 17)
        }
    }
    const texture = new CanvasTexture(canvas)
    texture.wrapS = RepeatWrapping
    texture.wrapT = RepeatWrapping
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    return texture
}

/** Chão: calçada escura com as ruas do mapa desenhadas por cima. */
function groundTexture(city: City): { texture: CanvasTexture; size: number; cx: number; cz: number } {
    const { bounds } = city
    const size = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) + 2 * GROUND_PAD
    const cx = (bounds.minX + bounds.maxX) / 2
    const cz = (bounds.minZ + bounds.maxZ) / 2
    const { canvas, context } = canvasOf(GROUND_PIXELS)
    const pixelsPerMeter = GROUND_PIXELS / size
    context.fillStyle = '#34322f'
    context.fillRect(0, 0, GROUND_PIXELS, GROUND_PIXELS)
    context.lineCap = 'round'
    context.lineJoin = 'round'
    const toPixel = (x: number, z: number): [number, number] => [
        (x - (cx - size / 2)) * pixelsPerMeter,
        (z - (cz - size / 2)) * pixelsPerMeter,
    ]
    // Desenha primeiro todas as calçadas, depois o asfalto e por fim as faixas centrais,
    // para os cruzamentos continuarem legíveis sem textura externa.
    for (const role of ['sidewalk', 'asphalt', 'center-line'] as const) {
        for (const road of city.roads) {
            const layer = roadPaintLayers(road.width).find((candidate) => candidate.role === role)
            if (!layer) continue
            context.strokeStyle = layer.color
            context.lineWidth = Math.max(1, layer.width * pixelsPerMeter)
            context.setLineDash(layer.dashes?.map((value) => value * pixelsPerMeter) ?? [])
            context.beginPath()
            for (let i = 0; i < road.line.length; i += 2) {
                const [px, pz] = toPixel(road.line[i] ?? 0, road.line[i + 1] ?? 0)
                if (i === 0) context.moveTo(px, pz)
                else context.lineTo(px, pz)
            }
            context.stroke()
        }
    }
    context.setLineDash([])
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    return { texture, size, cx, cz }
}

function geometryOf(data: MeshData): BufferGeometry {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(data.positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(data.colors, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(data.uvs, 2))
    geometry.setIndex(new Uint32BufferAttribute(data.indices, 1))
    return geometry
}

/** Céu em degradê de fim de tarde: horizonte quente, topo azul-escuro. */
function skyDome(aurora = false): Mesh {
    const geometry = new SphereGeometry(1500, 24, 16)
    const positions = geometry.getAttribute('position')
    const colors: number[] = []
    const color = new Color()
    const horizon = aurora ? new Color('#164768') : HORIZON
    const middle = aurora ? new Color('#392258') : MIDDLE
    const zenith = aurora ? new Color('#080c27') : ZENITH
    for (let i = 0; i < positions.count; i++) {
        const height = Math.max(0, positions.getY(i) / 1500)
        if (height < 0.35) color.copy(horizon).lerp(middle, height / 0.35)
        else color.copy(middle).lerp(zenith, (height - 0.35) / 0.65)
        colors.push(color.r, color.g, color.b)
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
    const material = new MeshBasicMaterial({
        vertexColors: true,
        side: BackSide,
        fog: false,
        depthWrite: false,
    })
    return new Mesh(geometry, material)
}

/** Desenho 3D em primeira pessoa da cidade (Three.js), sem luzes: cor por vértice e névoa. */
export const createThreeRenderer: CreateSwingRenderer = (canvas, city) => {
    const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
    renderer.setPixelRatio(pixelRatio)
    const scene = new Scene()
    const aurora = city.visual?.theme === 'aurora'
    scene.fog = new Fog(aurora ? new Color('#164768') : HORIZON.clone(), CITY_ATMOSPHERE.fogNear, CITY_ATMOSPHERE.fogFar)
    const camera = new PerspectiveCamera(FOV_STILL, 1, 0.3, 2200)
    camera.rotation.order = 'YXZ'

    const disposables: { dispose(): void }[] = [renderer]
    const track = <T extends { dispose(): void }>(item: T): T => {
        disposables.push(item)
        return item
    }

    const sky = skyDome(aurora)
    track(sky.material as MeshBasicMaterial)
    track(sky.geometry)
    scene.add(sky)

    const facade = track(facadeTexture())
    const wallMaterial = track(
        new MeshBasicMaterial({
            ...(aurora ? {} : { map: facade }),
            vertexColors: true,
            side: DoubleSide,
        }),
    )
    const roofMaterial = track(
        new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }),
    )
    const walls = new Mesh(track(geometryOf(buildWalls(city))), wallMaterial)
    const roofs = new Mesh(track(geometryOf(buildRoofs(city))), roofMaterial)
    scene.add(walls, roofs)

    if (aurora) {
        // Néon sem iluminação dinâmica, texturas ou chamadas de rede.
        const colors = [0x4af3ed, 0xff67c8, 0xa78bfa]
        const neonMaterials = colors.map((color) => track(new MeshBasicMaterial({ color, fog: false })))
        const trim = track(new BoxGeometry(1, 1, 1))
        // Um lote por material, em vez de quatro meshes por prédio a cada quadro.
        const batches = neonMaterials.map((material, group) => {
            const count = city.buildings.filter((_, id) => id % neonMaterials.length === group).length * 4
            const mesh = track(new InstancedMesh(trim, material, count))
            scene.add(mesh)
            return { mesh, next: 0 }
        })
        const transform = new Object3D()
        city.buildings.forEach((building, id) => {
            const xs = building.ring.filter((_, i) => i % 2 === 0)
            const zs = building.ring.filter((_, i) => i % 2 === 1)
            const minX = Math.min(...xs), maxX = Math.max(...xs)
            const minZ = Math.min(...zs), maxZ = Math.max(...zs)
            const batch = batches[id % batches.length]
            const add = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
                transform.position.set(x, y, z)
                transform.scale.set(sx, sy, sz)
                transform.updateMatrix()
                batch.mesh.setMatrixAt(batch.next++, transform.matrix)
            }
            for (const z of [minZ, maxZ]) {
                add((minX+maxX)/2, building.height-0.3, z, maxX-minX+0.4, 0.7, 0.5)
            }
            // Mesmas posições e escalas do néon original; a colisão continua no City v1.
            for (const x of [minX, maxX]) {
                add(x, building.height/2, minZ-0.1, 0.6, building.height, 0.6)
            }
        })
        for (const { mesh } of batches) {
            mesh.instanceMatrix.needsUpdate = true
            mesh.computeBoundingSphere()
        }
        const moon = new Mesh(track(new SphereGeometry(85, 24, 16)), track(new MeshBasicMaterial({ color: 0xc1b2ed, fog: false })))
        moon.position.set(0, 650, -850)
        scene.add(moon)
        const planet = new Mesh(track(new SphereGeometry(38, 20, 12)), track(new MeshBasicMaterial({ color: 0x5cd4e6, fog: false })))
        planet.position.set(350, 700, -1000)
        scene.add(planet)
        const ring = new Mesh(track(new TorusGeometry(64, 2.5, 6, 48)), neonMaterials[2])
        ring.position.copy(planet.position)
        ring.rotation.x = 0.8
        scene.add(ring)
        const water = new Mesh(track(new PlaneGeometry(8000, 8000)), track(new MeshBasicMaterial({ color: 0x164768, transparent: true, opacity: 0.65 })))
        water.rotation.x = -Math.PI / 2
        water.position.y = 0.05
        scene.add(water)
    }

    const ground = groundTexture(city)
    track(ground.texture)
    const streets = new Mesh(
        track(new PlaneGeometry(ground.size, ground.size)),
        track(new MeshBasicMaterial({ map: ground.texture })),
    )
    streets.rotation.x = -Math.PI / 2
    streets.position.set(ground.cx, 0, ground.cz)
    const base = new Mesh(
        track(new PlaneGeometry(8000, 8000)),
        track(new MeshBasicMaterial({ color: new Color(0.15, 0.15, 0.17) })),
    )
    base.rotation.x = -Math.PI / 2
    base.position.y = -0.1
    scene.add(base, streets)

    // Placas nas esquinas (só em mapas com nomes de rua); o poste evita ficar dentro de prédios.
    const index = createCityIndex(city)
    const signs = createStreetSigns(city, scene, (x, z) => index.clearance(x, z, 2) >= 2)
    disposables.push(signs)

    // Uma corda por lado (esquerda, centro, direita), que dividem a geometria e o material.
    const ropeGeometry = track(new CylinderGeometry(0.025, 0.025, 1, 6))
    const ropeMaterial = track(new MeshBasicMaterial({ color: 0xf2f2ff, fog: false }))
    const ropes = [-1, 0, 1].map(() => {
        const rope = new Mesh(ropeGeometry, ropeMaterial)
        rope.visible = false
        scene.add(rope)
        return rope
    })

    const onlineScene = createOnlineScene(scene)
    const classicFog = scene.fog

    // O Detalhado traz a própria cidade; trocar é só mostrar um conjunto e esconder o outro.
    const classicCity = [sky, walls, roofs, streets, base]
    async function loadAppearance() {
        const { createBlueHourScene } = await import('./blueHourDetail.js')
        const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
        return () => createBlueHourScene(city, index, () => motion?.matches ?? false)
    }

    let disposed = false
    async function warmShaders(next: BlueHourScene) {
        const programs = () => (renderer.info.programs ?? []) as { program: WebGLProgram; isReady?(): boolean }[]
        const known = new Set(programs())
        renderer.compile(next.group, camera, scene)
        const added = programs().filter((entry) => !known.has(entry))
        // A placa compila em paralelo; o Clássico segue na tela até tudo ficar pronto.
        const pending = () => added.some((entry) => entry.isReady?.() === false)
        while (!disposed && pending()) await new Promise((resolve) => setTimeout(resolve, 16))
        if (disposed) return
        // Só `false` é falha: com o contexto perdido a consulta devolve nulo, e o Three.js o refaz.
        const gl = renderer.getContext()
        if (added.some(({ program }) => gl.getProgramParameter(program, gl.LINK_STATUS) === false)) {
            throw new Error('A placa recusou um shader do visual Detalhado.')
        }
    }

    // Só o Detalhado baixa a resolução quando a placa não acompanha.
    let sharpness = 1
    let drawnArea = 0
    const setSharpness = (scale: number) => {
        if (scale === sharpness) return
        sharpness = scale
        renderer.setPixelRatio(pixelRatio * scale)
    }

    let look: BlueHourScene | null = null
    const visuals = createSwingVisual(loadAppearance, (next) => {
        next?.budget.reset()
        setSharpness(1)
        if (look) scene.remove(look.group)
        look = next
        if (next) scene.add(next.group)
        for (const object of classicCity) object.visible = !next
        scene.fog = next?.fog ?? classicFog
    }, warmShaders)

    const projected = new Vector3()
    const up = new Vector3(0, 1, 0)
    const from = new Vector3()
    const to = new Vector3()
    const direction = new Vector3()
    const orientation = new Quaternion()

    return {
        setOnline: (room, playerId, dt) => onlineScene.update(room, playerId, dt),
        setVisual: (visual) => aurora ? Promise.resolve(false) : visuals.select(visual),
        resize(width, height) {
            // Outra quantidade de pixels, outro custo: a medição recomeça da resolução cheia.
            const area = width * height
            if (Math.abs(area - drawnArea) > drawnArea * 0.1) {
                drawnArea = area
                look?.budget.reset()
                setSharpness(1)
            }
            renderer.setSize(width, height, false)
            camera.aspect = width / Math.max(1, height)
            camera.updateProjectionMatrix()
        },

        render(state) {
            const { position, velocity, yaw, pitch, webs } = state
            const speed = Math.hypot(velocity.x, velocity.y, velocity.z)
            const fov = FOV_STILL + (FOV_FAST - FOV_STILL) * Math.min(1, speed / MAX_SPEED)
            if (Math.abs(camera.fov - fov) > 0.05) {
                camera.fov = fov
                camera.updateProjectionMatrix()
            }
            // Inclina o corpo para o lado em que a corda o leva.
            const sideways = velocity.x * Math.cos(yaw) + velocity.z * Math.sin(yaw)
            const roll = webs.length > 0 ? -Math.max(-1, Math.min(1, sideways / MAX_SPEED)) * 0.15 : 0
            camera.position.set(position.x, position.y, position.z)
            camera.rotation.set(pitch, -yaw, roll, 'YXZ')
            sky.position.copy(camera.position)
            signs.update(position, yaw)
            if (look) {
                const now = performance.now()
                setSharpness(look.budget.sample(now))
                look.update(state, camera, now / 1000)
            }

            const ahead = forwardFromAngles(yaw, pitch)
            ropes.forEach((rope, slot) => {
                const web = webs.find((candidate) => candidate.side === slot - 1)
                if (!web) {
                    rope.visible = false
                    look?.webs.show(slot, web, from)
                    return
                }
                // A corda sai do pulso do lado que lançou (centro: pela direita, como antes).
                const lateral = web.side ? web.side * 0.55 : 0.45
                from.set(
                    position.x + ahead.x * 0.6 + Math.cos(yaw) * lateral,
                    position.y + ahead.y * 0.6 - 0.35,
                    position.z + ahead.z * 0.6 + Math.sin(yaw) * lateral,
                )
                if (look) {
                    rope.visible = false
                    look.webs.show(slot, web, from)
                    return
                }
                to.set(web.anchor.x, web.anchor.y, web.anchor.z)
                direction.subVectors(to, from)
                const length = direction.length()
                rope.visible = length > 0.01
                rope.position.copy(from).addScaledVector(direction, 0.5)
                rope.scale.set(1, length, 1)
                rope.quaternion.copy(orientation.setFromUnitVectors(up, direction.normalize()))
            })
            renderer.render(scene, camera)
        },

        project(point) {
            camera.updateMatrixWorld()
            camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
            const inCamera = projected.set(point.x, point.y, point.z).applyMatrix4(camera.matrixWorldInverse)
            const behind = inCamera.z > 0
            const ndc = projected.set(point.x, point.y, point.z).project(camera)
            return { x: (ndc.x + 1) / 2, y: (1 - ndc.y) / 2, behind }
        },

        dispose() {
            disposed = true
            onlineScene.dispose()
            visuals.dispose()
            for (const item of disposables) item.dispose()
        },
    }
}
