import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    Color,
    DoubleSide,
    Group,
    InstancedBufferAttribute,
    InstancedBufferGeometry,
    Mesh,
    ShaderMaterial,
} from 'three'

import { NIGHT_GLSL, NIGHT_OUTPUT, type NightLayer, type NightUniforms, glslColor, randomSequence } from './atmosphere.js'
import { GROUND_LIFT_GLSL, GROUND_LIGHT_GLSL } from './roadSurface.js'
import { type Run, type StreetNetwork, straightRuns } from './streetNetwork.js'

/** Um veículo decorativo: anda em loop num trecho reto, sempre pela mão direita. */
export interface Vehicle {
    /** Início do trecho já deslocado para a faixa, e direção de marcha (unitária). */
    readonly x: number
    readonly z: number
    readonly dx: number
    readonly dz: number
    /** Comprimento do trecho, fase inicial (m) e velocidade (m/s). */
    readonly length: number
    readonly phase: number
    readonly speed: number
    readonly bus: boolean
    readonly color: readonly [number, number, number]
    /** Número entre 0 e 1 estável por veículo, para variar detalhes. */
    readonly seed: number
    /** Distância, no trecho, entre o centro deste veículo e o do mais próximo à frente. */
    readonly gap: number
    readonly corridor: number
    /** Deslocamento lateral do eixo da via (positivo = à direita do sentido do corredor). */
    readonly lane: number
    /** `true` quando anda no sentido do corredor. */
    readonly forward: boolean
}

export const MAX_VEHICLES = 900

const CAR_COLORS = [
    ['#e9eaee', 30], ['#a3a9b2', 22], ['#16171b', 22], ['#6a1019', 9], ['#1f2c4d', 6], ['#d9a312', 5], ['#4d525c', 6],
] as const
const BUS_COLORS = ['#eceff4', '#e4eaf3', '#f2f0ea', '#dfe6ee'] as const

function pickCarColor(value: number): string {
    const total = CAR_COLORS.reduce((sum, [, weight]) => sum + weight, 0)
    let at = value * total
    for (const [hex, weight] of CAR_COLORS) {
        at -= weight
        if (at <= 0) return hex
    }
    return CAR_COLORS[0][0]
}

function linear(hex: string): [number, number, number] {
    const { r, g, b } = new Color(hex)
    return [r, g, b]
}

/**
 * Distribui os veículos: faixas pela largura da via, uma faixa de ônibus nas avenidas e espaços
 * regulares com folga. `scale` afasta todo mundo para caber no orçamento.
 */
function nearestOnRun(run: Run, point: { x: number; z: number }): number {
    const t = Math.min(Math.max((point.x - run.x0) * run.dx + (point.z - run.z0) * run.dz, 0), run.length)
    return Math.hypot(point.x - run.x0 - run.dx * t, point.z - run.z0 - run.dz * t)
}

function layout(
    network: StreetNetwork,
    runsByCorridor: readonly (readonly Run[])[],
    scale: number,
    focus: { x: number; z: number },
): Vehicle[] {
    const random = randomSequence(90210)
    const vehicles: Vehicle[] = []
    for (const corridor of network.corridors) {
        const hw = corridor.width / 2
        const lanesPerSide = hw < 5.5 ? 1 : 2
        const laneWidth = hw / lanesPerSide
        const busy = corridor.width >= 14
        // As avenidas levam o tráfego; as ruas estreitas ficam quase vazias para caber no orçamento.
        const baseGap = (busy ? 13 : corridor.width >= 10 ? 70 : corridor.width >= 8 ? 110 : 200) * scale
        for (const run of runsByCorridor[corridor.id] ?? []) {
            if (run.length < 30) continue
            // Perto do ponto de partida o tráfego é denso; longe, ralo: o orçamento é de poucas centenas.
            const near = nearestOnRun(run, focus)
            const falloff = near < 250 ? 1 : near < 600 ? 1.8 : near < 1000 ? 3.2 : 6
            const rx = -run.dz, rz = run.dx
            for (const forward of [true, false]) {
                for (let k = 0; k < lanesPerSide; k++) {
                    const busLane = busy && forward && k === lanesPerSide - 1
                    const offset = laneWidth * (k + 0.5)
                    const sign = forward ? 1 : -1
                    const gap = (busLane ? 80 * scale : baseGap) * falloff
                    const count = Math.floor(run.length / gap)
                    if (count < 1) continue
                    const spacing = run.length / count
                    const speed = busLane ? 6.5 : 8 + random() * 3.5 - k * 1.2
                    const startX = forward ? run.x0 : run.x0 + run.dx * run.length
                    const startZ = forward ? run.z0 : run.z0 + run.dz * run.length
                    const dx = run.dx * sign, dz = run.dz * sign
                    for (let i = 0; i < count; i++) {
                        const bus = busLane || (!busy ? false : random() < 0.05)
                        const seed = random()
                        const phase = (i + 0.5 + (random() - 0.5) * 0.5) * spacing
                        const color = bus
                            ? linear(BUS_COLORS[Math.floor(random() * BUS_COLORS.length)] ?? '#ffffff')
                            : linear(pickCarColor(random()))
                        vehicles.push({
                            x: startX + rx * sign * offset,
                            z: startZ + rz * sign * offset,
                            dx, dz, length: run.length, phase, speed, bus, color, seed,
                            gap: spacing, corridor: corridor.id, lane: sign * offset, forward,
                        })
                    }
                }
            }
        }
    }
    return vehicles
}

/** Posiciona o tráfego; se passar de `cap`, aumenta o espaçamento até caber. Determinístico. */
export function planTraffic(
    network: StreetNetwork,
    cap = MAX_VEHICLES,
    focus: { x: number; z: number } = { x: 0, z: 0 },
): Vehicle[] {
    const runs = network.corridors.map((corridor) => straightRuns(corridor))
    let scale = 1
    let vehicles = layout(network, runs, scale, focus)
    while (vehicles.length > cap) {
        scale *= Math.max(1.03, Math.min(vehicles.length / cap, 1.5) ** 0.8)
        vehicles = layout(network, runs, scale, focus)
    }
    return vehicles
}

// ---------------------------------------------------------------------------------------------
// Geometria dos veículos: caixas afuniladas com normais planas e o atributo de vidro.

interface BodyMesh {
    position: number[]
    normal: number[]
    glass: number[]
}

type V3 = readonly [number, number, number]

/** Caixa afunilada: base e topo retangulares (x, z da frente, z de trás); `glass` marca as laterais. */
function addFrustum(
    mesh: BodyMesh,
    y0: number,
    y1: number,
    bottom: readonly [number, number, number],
    top: readonly [number, number, number],
    glass: number,
): void {
    const [bx, bf, br] = bottom, [tx, tf, tr] = top
    const corner = (x: number, y: number, z: number): V3 => [x, y, z]
    const bFL = corner(-bx, y0, bf), bFR = corner(bx, y0, bf), bRL = corner(-bx, y0, br), bRR = corner(bx, y0, br)
    const tFL = corner(-tx, y1, tf), tFR = corner(tx, y1, tf), tRL = corner(-tx, y1, tr), tRR = corner(tx, y1, tr)
    const centre: V3 = [0, (y0 + y1) / 2, (bf + br + tf + tr) / 4]
    const quad = (a: V3, b: V3, c: V3, d: V3, flag: number) => {
        let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])
        let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])
        let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        const length = Math.hypot(nx, ny, nz) || 1
        nx /= length; ny /= length; nz /= length
        const mid: V3 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2]
        const outward = nx * (mid[0] - centre[0]) + ny * (mid[1] - centre[1]) + nz * (mid[2] - centre[2])
        const order = outward >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]
        for (const p of order) {
            mesh.position.push(...p)
            mesh.normal.push(outward >= 0 ? nx : -nx, outward >= 0 ? ny : -ny, outward >= 0 ? nz : -nz)
            mesh.glass.push(flag)
        }
    }
    quad(tFL, tFR, tRR, tRL, 0)
    quad(bFL, bFR, tFR, tFL, glass)
    quad(bRR, bRL, tRL, tRR, glass)
    quad(bRL, bFL, tFL, tRL, glass)
    quad(bFR, bRR, tRR, tFR, glass)
}

function bodyGeometry(mesh: BodyMesh): InstancedBufferGeometry {
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(mesh.position), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(mesh.normal), 3))
    geometry.setAttribute('aGlass', new BufferAttribute(new Float32Array(mesh.glass), 1))
    return geometry
}

/**
 * Carro de passeio: para-choques e portas até a linha das janelas, capô inclinado e cabine
 * envidraçada. As rodas e a sombra embaixo são pintadas no shader. Frente em -Z.
 */
export function carMesh(): BodyMesh {
    const mesh: BodyMesh = { position: [], normal: [], glass: [] }
    addFrustum(mesh, 0, 0.56, [0.88, -2.14, 2.12], [0.92, -2.2, 2.16], 0)
    addFrustum(mesh, 0.56, 0.9, [0.92, -2.2, 2.16], [0.84, -1.75, 2.02], 0)
    addFrustum(mesh, 0.9, 1.42, [0.82, -1.05, 1.7], [0.63, -0.25, 0.95], 1)
    return mesh
}

/** Ônibus: saia, faixa de janelas e teto, com a frente um pouco inclinada. Frente em -Z. */
export function busMesh(): BodyMesh {
    const mesh: BodyMesh = { position: [], normal: [], glass: [] }
    addFrustum(mesh, 0, 1.15, [1.28, -5.85, 5.85], [1.28, -5.85, 5.85], 0)
    addFrustum(mesh, 1.15, 2.5, [1.28, -5.85, 5.85], [1.25, -5.72, 5.8], 1)
    addFrustum(mesh, 2.5, 3.1, [1.25, -5.72, 5.8], [1.16, -5.5, 5.65], 0)
    return mesh
}

/** Seis quadros por veículo: 4 faróis/lanternas, o cone do farol no chão e o reflexo molhado. */
function lightGeometry(): InstancedBufferGeometry {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const
    const part: number[] = [], position: number[] = [], index: number[] = []
    for (let id = 0; id < 7; id++) {
        const base = part.length / 3
        for (const [cx, cy] of corners) {
            part.push(id, cx, cy)
            position.push(0, 0, 0)
        }
        index.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
    const geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    geometry.setAttribute('aPart', new BufferAttribute(new Float32Array(part), 3))
    geometry.setIndex(index)
    return geometry
}

// ---------------------------------------------------------------------------------------------
// Shaders

/** Posição do veículo no instante uTime, calculada na GPU: nada é enviado a cada quadro. */
const PLACE_GLSL = /* glsl */ `
    attribute vec4 aStart;
    attribute vec4 aMotion;
    attribute vec4 aColor;
    ${GROUND_LIFT_GLSL}

    struct Pose { vec3 centre; vec3 forward; vec3 right; float fade; };

    Pose placeVehicle() {
        float length_ = aMotion.x;
        float s = mod(aMotion.y + aMotion.z * uTime, length_);
        vec2 centre = aStart.xy + aStart.zw * s;
        float far = distance(vec3(centre.x, 1., centre.y), cameraPosition);
        // Some nas pontas do trecho e longe, encolhendo, para nada aparecer de repente.
        float fade = smoothstep(0., 12., s) * smoothstep(0., 12., length_ - s) * (1. - smoothstep(520., 700., far));
        float lift = 5.4 * groundLift(far);
        return Pose(vec3(centre.x, lift, centre.y), vec3(aStart.z, 0., aStart.w), vec3(-aStart.w, 0., aStart.z), fade);
    }
`

const BODY_VERTEX = /* glsl */ `
    uniform float uTime;
    ${PLACE_GLSL}
    attribute float aGlass;
    varying vec3 vNormal;
    varying vec3 vWorld;
    varying vec3 vColor;
    varying float vGlass;
    varying vec3 vLocal;
    varying float vSide;
    varying float vBus;
    void main() {
        Pose pose = placeVehicle();
        vec3 local = position * pose.fade;
        vec3 world = pose.centre + pose.right * local.x + vec3(0., local.y, 0.) - pose.forward * local.z;
        vNormal = pose.right * normal.x + vec3(0., normal.y, 0.) - pose.forward * normal.z;
        vWorld = world;
        vColor = aColor.rgb;
        vGlass = aGlass;
        vLocal = position;
        vSide = abs(normal.x);
        vBus = aMotion.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
    }
`

const BODY_FRAGMENT = /* glsl */ `
    ${NIGHT_GLSL}
    varying vec3 vNormal;
    varying vec3 vWorld;
    varying vec3 vColor;
    varying float vGlass;
    varying vec3 vLocal;
    varying float vSide;
    varying float vBus;
    void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 R = reflect(-V, N);
        float fres = .04 + .96 * pow(1. - clamp(dot(N, V), 0., 1.), 4.);
        vec3 mirror = skyTone(normalize(vec3(R.x, abs(R.y) + .02, R.z)));
        // Luz de rua que sobe do asfalto molhado e tinge as laterais; céu azul no teto.
        float up = .5 + .5 * N.y;
        vec3 ambient = mix(vec3(.4, .27, .16), vec3(.24, .23, .27), up);
        vec3 col = vColor * ambient * smoothstep(.1, .7, vLocal.y);
        col += mirror * fres * .3 + mirror * .015;
        bool bus = vBus > .5;
        float along = abs(vLocal.z - (bus ? .4 : 0.));
        // Janelas separadas por colunas; o ônibus anda aceso por dentro.
        float pillar = bus ? step(.09, abs(fract(vLocal.z / 1.45) - .5)) : step(.05, abs(vLocal.z - .32));
        vec3 glass = ${glslColor('#060a14')} + mirror * (.05 + .5 * fres);
        if (bus) glass += vec3(.62, .5, .33) * (.35 + .4 * (1. - smoothstep(1.3, 2.6, vLocal.y)));
        col = mix(col, glass, vGlass * mix(1., pillar, step(.5, vSide)));
        // Rodas e caixa de roda nas laterais, e a sombra escura sob o carro.
        float wheel = length(vec2(along - (bus ? 3.6 : 1.36), vLocal.y - (bus ? .48 : .33)));
        float radius = bus ? .5 : .35;
        float arch = step(.5, vSide) * (1. - smoothstep(radius, radius + .05, wheel));
        vec3 tyre = mix(vec3(.012), vec3(.11, .1, .1), step(wheel, radius * .55));
        col = mix(col, tyre, arch);
        col = mix(col, vec3(.006, .006, .01), (1. - arch) * (1. - smoothstep(.2, .3, vLocal.y)));
        gl_FragColor = vec4(nightHaze(col, vWorld), 1.);
        ${NIGHT_OUTPUT}
    }
`

const LIGHT_VERTEX = /* glsl */ `
    uniform float uTime;
    uniform float uPx;
    ${PLACE_GLSL}
    ${GROUND_LIGHT_GLSL}
    attribute vec3 aPart;
    varying vec2 vCorner;
    varying vec3 vTint;
    varying float vType;
    varying float vGain;
    varying float vSeed;
    void main() {
        Pose pose = placeVehicle();
        bool bus = aMotion.w > .5;
        float halfLength = bus ? 5.8 : 2.1;
        float lampX = bus ? .9 : .62;
        float lampY = bus ? .85 : .66;
        float id = aPart.x;
        vec2 corner = aPart.yz;
        vec3 toCam = cameraPosition - pose.centre;
        float dist = length(toCam);
        float facing = dot(pose.forward.xz, normalize(toCam.xz + 1e-4));
        float head = .12 + .88 * smoothstep(-.25, .5, facing);
        float tail = .12 + .88 * (1. - smoothstep(-.5, .25, facing));
        float haze = 1. - exp(-pow(dist * .00105, 1.55));
        float visible = pose.fade * (1. - .7 * haze);
        vec3 pos;
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float minSize = dist * uPx * 4.2;
        float farGain = 1. / (1. + dist * .0018);
        // Rente à rua as manchas do chão se empilham na tela: ali cada uma brilha menos.
        float raised = mix(.22, 1., smoothstep(2., 26., toCam.y));
        vTint = vec3(1.);
        vGain = 0.;
        vType = 0.;
        if (id < 3.5) {
            // Farol (0, 1) ou lanterna (2, 3): quadro sempre de frente para a câmera.
            float side = mod(id, 2.) < .5 ? -1. : 1.;
            bool isHead = id < 1.5;
            vec3 at = pose.centre + pose.right * side * lampX + vec3(0., lampY, 0.)
                + pose.forward * (isHead ? halfLength : -halfLength);
            float size = max(isHead ? .27 : .24, minSize);
            pos = at + (camRight * corner.x + camUp * corner.y) * size * pose.fade;
            vTint = isHead ? vec3(1., .86, .58) : vec3(1., .07, .03);
            vGain = (isHead ? head * 2.6 : tail * 2.1) * visible * mix(1., farGain * 3.2, smoothstep(40., 250., dist));
        } else if (id < 4.5) {
            // Cone do farol no chão, à frente: sempre presente, mais forte vindo na nossa direção.
            float ahead = corner.y * .5 + .5;
            pos = pose.centre + pose.forward * (halfLength + ahead * (bus ? 16. : 13.)) + pose.right * corner.x * (1.3 + ahead * 1.8);
            pos.y = 5.5 * groundLift(distance(vec3(pos.x, 0., pos.z), cameraPosition));
            // Dourado e contido: os cones de uma fila se somam na tela e estourariam em branco.
            vTint = vec3(1., .6, .24);
            vGain = (.34 + .5 * head) * visible * farGain * raised * .62;
            vType = 1.;
        } else {
            // Reflexo no asfalto molhado: uma mancha esticada na direção da câmera, sob a lâmpada.
            bool isHead = id < 5.5;
            vec3 at = pose.centre + pose.forward * (isHead ? halfLength : -halfLength);
            vec2 towards = normalize(toCam.xz + 1e-4);
            // Comprimento do reflexo: a imagem espelhada da lâmpada, vista da altura da câmera.
            float flat_ = length(toCam.xz);
            float length_ = clamp(max(flat_ * .65 / (max(cameraPosition.y, .5) + .65) * 1.6, 2.5 + dist * .02), 2.5, 60.);
            float wide = max(.28, dist * uPx * 1.8);
            pos = at + vec3(towards.x, 0., towards.y) * (corner.y * .5 + .5) * length_
                + vec3(-towards.y, 0., towards.x) * corner.x * wide;
            pos.y = 5.5 * groundLift(distance(vec3(pos.x, 0., pos.z), cameraPosition));
            vTint = isHead ? vec3(1., .66, .3) : vec3(1., .08, .03);
            vGain = (isHead ? head * 1.25 : tail * 3.1) * visible * farGain * raised;
            vType = 2.;
        }
        vCorner = corner;
        vSeed = aColor.w;
        gl_Position = id < 3.5 ? projectionMatrix * viewMatrix * vec4(pos, 1.) : projectGroundLight(pos, uPx);
    }
`

const LIGHT_FRAGMENT = /* glsl */ `
    ${NIGHT_GLSL}
    varying vec2 vCorner;
    varying vec3 vTint;
    varying float vType;
    varying float vGain;
    varying float vSeed;
    void main() {
        float r2 = dot(vCorner, vCorner);
        float v = (vCorner.y * .5 + .5);
        float shape;
        if (vType < .5) shape = (exp(-4. * r2) + .8 * exp(-26. * r2)) * (1. - smoothstep(.6, 1., r2));
        else if (vType < 1.5) shape = exp(-vCorner.x * vCorner.x * 2.2) * (1. - smoothstep(.5, 1., abs(vCorner.x))) * pow(1. - v, 1.6) * smoothstep(0., .12, v);
        else shape = exp(-vCorner.x * vCorner.x * (4. + 5. * v)) * (1. - smoothstep(.5, 1., abs(vCorner.x))) * pow(1. - v, 1.4) * (.45 + 1.1 * texture2D(uNoise, vec2(vCorner.x * .2 + vSeed * 9., v * .07)).a);
        gl_FragColor = vec4(vTint * shape * vGain, 1.);
        ${NIGHT_OUTPUT}
    }
`

/** Atributos por instância: início + direção, movimento (comprimento, fase, velocidade, tipo), cor. */
function fillInstances(geometry: InstancedBufferGeometry, vehicles: readonly Vehicle[]): void {
    const start = new Float32Array(vehicles.length * 4)
    const motion = new Float32Array(vehicles.length * 4)
    const color = new Float32Array(vehicles.length * 4)
    vehicles.forEach((v, i) => {
        start.set([v.x, v.z, v.dx, v.dz], i * 4)
        motion.set([v.length, v.phase, v.speed, v.bus ? 1 : 0], i * 4)
        color.set([...v.color, v.seed], i * 4)
    })
    geometry.setAttribute('aStart', new InstancedBufferAttribute(start, 4))
    geometry.setAttribute('aMotion', new InstancedBufferAttribute(motion, 4))
    geometry.setAttribute('aColor', new InstancedBufferAttribute(color, 4))
    geometry.instanceCount = vehicles.length
}

export interface TrafficLayer extends NightLayer {
    readonly vehicles: readonly Vehicle[]
}

/** Tráfego decorativo: carros e ônibus numa draw cada, mais as luzes aditivas numa terceira. */
export function createTraffic(
    network: StreetNetwork,
    uniforms: NightUniforms,
    focus: { x: number; z: number } = { x: 0, z: 0 },
): TrafficLayer {
    const vehicles = planTraffic(network, MAX_VEHICLES, focus)
    const cars = vehicles.filter((v) => !v.bus)
    const buses = vehicles.filter((v) => v.bus)
    const px = { value: 0.0014 }
    const group = new Group()
    const geometries: BufferGeometry[] = []
    const materials: ShaderMaterial[] = []
    const add = (geometry: InstancedBufferGeometry, list: readonly Vehicle[], material: ShaderMaterial, order: number) => {
        fillInstances(geometry, list)
        geometries.push(geometry)
        materials.push(material)
        const mesh = new Mesh(geometry, material)
        mesh.frustumCulled = false
        mesh.renderOrder = order
        group.add(mesh)
    }
    const body = () =>
        new ShaderMaterial({
            uniforms: { ...uniforms },
            vertexShader: BODY_VERTEX,
            fragmentShader: BODY_FRAGMENT,
        })
    if (cars.length > 0) add(bodyGeometry(carMesh()), cars, body(), 4)
    if (buses.length > 0) add(bodyGeometry(busMesh()), buses, body(), 4)
    const lights = new ShaderMaterial({
        uniforms: { ...uniforms, uPx: px },
        vertexShader: LIGHT_VERTEX,
        fragmentShader: LIGHT_FRAGMENT,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
    })
    // Por cima do horizonte distante, que é pintado depois do céu.
    add(lightGeometry(), vehicles, lights, 12)
    return {
        object: group,
        vehicles,
        update: ({ camera }) => {
            // Tamanho de um pixel por metro de distância, supondo ~900 px de altura.
            px.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / 900
        },
        dispose() {
            for (const geometry of geometries) geometry.dispose()
            for (const material of materials) material.dispose()
        },
    }
}
