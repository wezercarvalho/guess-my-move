import { type CityIndex } from '@guess-my-move/swing'
import {
    BufferAttribute,
    BufferGeometry,
    Color,
    CustomBlending,
    DataTexture,
    DoubleSide,
    Group,
    InstancedMesh,
    LinearFilter,
    LinearMipmapLinearFilter,
    Matrix4,
    OneFactor,
    OneMinusSrcAlphaFactor,
    Quaternion,
    RGBAFormat,
    ShaderMaterial,
    UnsignedByteType,
    Vector3,
} from 'three'

import { NIGHT_GLSL, NIGHT_OUTPUT, type NightLayer, type NightUniforms, randomSequence } from './atmosphere.js'
import { GROUND_LIFT_GLSL, GROUND_LIGHT_GLSL } from './roadSurface.js'
import {
    STREET,
    type StreetNetwork,
    createRoadQuery,
    crossingClearance,
    pointAt,
} from './streetNetwork.js'

export interface Lamp {
    readonly x: number
    readonly z: number
    /** Ângulo em Y do braço, que aponta para o eixo da rua. */
    readonly yaw: number
    readonly corridor: number
    readonly s: number
}

export interface Tree {
    readonly x: number
    readonly z: number
    /** Meia-largura da copa, em metros (a copa tem de 9 a 14 m de diâmetro). */
    readonly radius: number
    readonly height: number
    readonly yaw: number
    readonly jacaranda: boolean
    readonly seed: number
    readonly corridor: number
    readonly s: number
}

export interface StreetLifePlan {
    readonly lamps: readonly Lamp[]
    readonly trees: readonly Tree[]
}

/** Margem mínima até o prédio, em metros, para um poste e para o tronco de uma árvore. */
const LAMP_CLEARANCE = 1.2
const TREE_CLEARANCE = 2.6

/**
 * Decide onde ficam postes e árvores, só nas calçadas: longe de prédios, do asfalto das vias
 * vizinhas e dos cruzamentos. Os postes seguem o ritmo que o chão usa para as manchas de luz.
 */
export function planStreetLife(
    network: StreetNetwork,
    index: Pick<CityIndex, 'clearance'>,
): StreetLifePlan {
    const road = createRoadQuery(network)
    const random = randomSequence(5150)
    const lamps: Lamp[] = []
    const trees: Tree[] = []
    for (const corridor of network.corridors) {
        const hw = corridor.width / 2
        let k = 0
        for (let s = STREET.lampPhase; s < corridor.length; s += STREET.lampGap, k++) {
            const side = k % 2 === 0 ? 1 : -1
            const here = pointAt(corridor, s)
            const offset = hw + 1
            const x = here.x - here.dz * side * offset, z = here.z + here.dx * side * offset
            if (crossingClearance(network, corridor.id, s) < 2.5) continue
            if (index.clearance(x, z, 3) < LAMP_CLEARANCE) continue
            if (road.gap(x, z) < 0.8) continue
            lamps.push({ x, z, yaw: armYaw(here.dz * side, -here.dx * side), corridor: corridor.id, s })
        }
        if (corridor.width < 8) continue
        let j = 0
        for (let s = STREET.treePhase; s < corridor.length; s += STREET.treeGap, j++) {
            if (crossingClearance(network, corridor.id, s) < 8) continue
            for (const side of [1, -1]) {
                // As árvores dos dois lados ficam alternadas, e um pouco irregulares.
                const along = s + (side > 0 ? 0 : STREET.treeGap / 2) + (random() - 0.5) * 2
                const at = pointAt(corridor, Math.min(Math.max(along, 0), corridor.length))
                if (crossingClearance(network, corridor.id, along) < 8) continue
                const offset = hw + 2.2 + random() * 0.5
                const x = at.x - at.dz * side * offset, z = at.z + at.dx * side * offset
                if (index.clearance(x, z, 4) < TREE_CLEARANCE) continue
                if (road.gap(x, z) < 1.8) continue
                trees.push({
                    x,
                    z,
                    radius: 4.2 + random() * 2.4,
                    height: 8.5 + random() * 4,
                    yaw: random() * Math.PI * 2,
                    jacaranda: random() < 0.2,
                    seed: random(),
                    corridor: corridor.id,
                    s: along,
                })
            }
        }
    }
    return { lamps, trees }
}

/** Ângulo em Y que leva o +X local à direção (dx, dz) que sai da calçada para a rua. */
function armYaw(towardsX: number, towardsZ: number): number {
    return Math.atan2(-towardsZ, towardsX)
}

// ---------------------------------------------------------------------------------------------
// Geometria

interface RawMesh {
    position: number[]
    uv: number[]
    part: number[]
    corner: number[]
    normal: number[]
    lobe: number[]
    index: number[]
}

function rawMesh(): RawMesh {
    return { position: [], uv: [], part: [], corner: [], normal: [], lobe: [], index: [] }
}

interface VertexExtras {
    corner?: readonly number[]
    normal?: readonly number[]
    lobe?: readonly number[]
}

function pushVertex(mesh: RawMesh, p: readonly number[], uv: readonly number[], part: number, extras: VertexExtras = {}): number {
    const { corner = [0, 0], normal = [0, 0, 0], lobe = [0, 0, 0, 1] } = extras
    mesh.position.push(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0)
    mesh.uv.push(uv[0] ?? 0, uv[1] ?? 0)
    mesh.part.push(part)
    mesh.corner.push(corner[0] ?? 0, corner[1] ?? 0)
    mesh.normal.push(normal[0] ?? 0, normal[1] ?? 0, normal[2] ?? 0)
    mesh.lobe.push(lobe[0] ?? 0, lobe[1] ?? 0, lobe[2] ?? 0, lobe[3] ?? 1)
    return mesh.position.length / 3 - 1
}

function addBox(mesh: RawMesh, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
    const c = [
        [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
        [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
    ] as const
    const base = c.map((p) => pushVertex(mesh, p, [0, 0], 0))
    const faces = [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]] as const
    for (const [a, b, d, e] of faces) mesh.index.push(base[a] ?? 0, base[b] ?? 0, base[d] ?? 0, base[a] ?? 0, base[d] ?? 0, base[e] ?? 0)
}

/** Prisma de `sides` lados e afunilado entre dois pontos; serve de poste, tronco e galho. */
function addPrism(mesh: RawMesh, sides: number, from: Vector3, to: Vector3, r0: number, r1: number, part: number): void {
    const axis = to.clone().sub(from).normalize()
    const helper = Math.abs(axis.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
    const t = new Vector3().crossVectors(helper, axis).normalize()
    const b = new Vector3().crossVectors(axis, t)
    const ring = (centre: Vector3, r: number, v: number) =>
        Array.from({ length: sides }, (_, i) => {
            const a = (i / sides) * Math.PI * 2
            const p = centre.clone().addScaledVector(t, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r)
            return pushVertex(mesh, [p.x, p.y, p.z], [i / sides, v], part)
        })
    const bottom = ring(from, r0, 0), top = ring(to, r1, 1)
    for (let i = 0; i < sides; i++) {
        const n = (i + 1) % sides
        mesh.index.push(bottom[i] ?? 0, bottom[n] ?? 0, top[n] ?? 0, bottom[i] ?? 0, top[n] ?? 0, top[i] ?? 0)
    }
}

function toGeometry(mesh: RawMesh, kind: 'lamp' | 'tree'): BufferGeometry {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(mesh.position), 3))
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(mesh.uv), 2))
    geometry.setAttribute('aPart', new BufferAttribute(new Float32Array(mesh.part), 1))
    if (kind === 'lamp') geometry.setAttribute('aCorner', new BufferAttribute(new Float32Array(mesh.corner), 2))
    else {
        geometry.setAttribute('normal', new BufferAttribute(new Float32Array(mesh.normal), 3))
        geometry.setAttribute('aLobe', new BufferAttribute(new Float32Array(mesh.lobe), 4))
    }
    geometry.setIndex(new BufferAttribute(new Uint16Array(mesh.index), 1))
    return geometry
}

export const LAMP_HEIGHT = 8.6
const LAMP_REACH = 2.1

/**
 * Poste fino com braço e cabeça, mais dois quadros: o brilho da lâmpada (aPart 1) e o reflexo
 * esticado no asfalto molhado (aPart 2). +X é para a rua.
 */
export function lampGeometry(): BufferGeometry {
    const mesh = rawMesh()
    addPrism(mesh, 4, new Vector3(0, 0, 0), new Vector3(0, LAMP_HEIGHT, 0), 0.11, 0.07, 0)
    addBox(mesh, 0, LAMP_REACH + 0.3, LAMP_HEIGHT - 0.15, LAMP_HEIGHT, -0.04, 0.04)
    addBox(mesh, LAMP_REACH - 0.45, LAMP_REACH + 0.45, LAMP_HEIGHT - 0.3, LAMP_HEIGHT - 0.15, -0.2, 0.2)
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const
    for (const part of [1, 2]) {
        const quad = corners.map((corner) => pushVertex(mesh, [LAMP_REACH, LAMP_HEIGHT - 0.4, 0], [0, 0], part, { corner }))
        mesh.index.push(quad[0] ?? 0, quad[1] ?? 0, quad[2] ?? 0, quad[0] ?? 0, quad[2] ?? 0, quad[3] ?? 0)
    }
    return toGeometry(mesh, 'lamp')
}

/** Lóbulos da copa (centro e raio): cinco massas de folhas, o que dá silhueta irregular e larga. */
const LOBES = [
    [0, 9, 0, 2.5],
    [2.9, 7.2, 0.7, 2.6],
    [-2.7, 7.6, -1, 2.6],
    [0.5, 6, 2.9, 2.4],
    [-1, 5.6, -2.6, 2.3],
    [2.4, 5.2, -2.2, 2],
] as const
export const TREE_HEIGHT = 11.5
/** Meia-largura da copa de referência; a instância escala em torno dela. */
export const TREE_RADIUS = 5

/** Cartão de folhas voltado para `normal`, com um giro `roll`; uv de 0 a 1. */
function addCard(mesh: RawMesh, centre: Vector3, normal: Vector3, size: number, roll: number, lobe: readonly number[]): void {
    const n = normal.clone().normalize()
    const helper = Math.abs(n.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
    const t = new Vector3().crossVectors(helper, n).normalize()
    const b = new Vector3().crossVectors(n, t)
    const cos = Math.cos(roll), sin = Math.sin(roll)
    const u = t.clone().multiplyScalar(cos).addScaledVector(b, sin).multiplyScalar(size / 2)
    const v = b.clone().multiplyScalar(cos).addScaledVector(t, -sin).multiplyScalar(size / 2)
    const at = (a: number, c: number) => centre.clone().addScaledVector(u, a).addScaledVector(v, c)
    const base = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => {
        const p = at(a ?? 0, c ?? 0)
        return pushVertex(mesh, [p.x, p.y, p.z], [(a ?? 0) * 0.5 + 0.5, (c ?? 0) * 0.5 + 0.5], 0, { normal: [n.x, n.y, n.z], lobe })
    })
    mesh.index.push(base[0] ?? 0, base[1] ?? 0, base[2] ?? 0, base[0] ?? 0, base[2] ?? 0, base[3] ?? 0)
}

/**
 * Árvore de referência (copa de 11 m de largura e 11,5 m de altura): tronco, cinco galhos e
 * dezoito cartões de folhas em seis lóbulos de alturas diferentes, o que dá uma copa alta e
 * irregular. Cada lóbulo tem dois cartões em casca (para cima e para fora) e um por baixo.
 */
export function treeGeometry(): BufferGeometry {
    const mesh = rawMesh()
    addPrism(mesh, 5, new Vector3(0, 0, 0), new Vector3(0, 4.2, 0), 0.3, 0.16, 1)
    LOBES.forEach(([cx, cy, cz, r], k) => {
        const lobe = [cx, cy, cz, r]
        const centre = new Vector3(cx, cy, cz)
        if (k > 0) addPrism(mesh, 3, new Vector3(0, 3.7, 0), new Vector3(cx * 0.8, cy - 1.4, cz * 0.8), 0.13, 0.05, 1)
        for (let i = 0; i < 2; i++) {
            const a = (i / 2) * Math.PI + k * 1.9
            const dir = new Vector3(Math.cos(a) * 0.75, 0.6, Math.sin(a) * 0.75)
            addCard(mesh, centre.clone().addScaledVector(dir, r * 0.5), dir, r * 2.2, i * 1.7 + k, lobe)
        }
        const down = new Vector3(Math.cos(k * 2.1) * 0.3, -1, Math.sin(k * 2.1) * 0.3)
        addCard(mesh, centre.clone().addScaledVector(down, r * 0.42), down, r * 2.1, k * 0.9, lobe)
    })
    const crown = [0, 7, 0, 5.5]
    addCard(mesh, new Vector3(0, 7, 0), new Vector3(1, 0, 0.15), 8.6, 0.2, crown)
    addCard(mesh, new Vector3(0, 7, 0), new Vector3(0.15, 0, 1), 8.6, 1.1, crown)
    return toGeometry(mesh, 'tree')
}

/**
 * Textura de folhagem pintada uma vez: centenas de folhinhas num disco irregular. R é a luminância
 * de cada folha e A a cobertura; a cor vem do shader (verde ou jacarandá).
 */
export function leafTexture(size = 256): DataTexture {
    const random = randomSequence(7331)
    const data = new Uint8Array(size * size * 4)
    const centre = size / 2
    const leaves = 1000
    for (let n = 0; n < leaves; n++) {
        // Distribuição em disco, mais rala na borda, para a silhueta ficar irregular.
        const radius = Math.sqrt(random()) * centre * 0.86
        const angle = random() * Math.PI * 2
        const cx = centre + Math.cos(angle) * radius
        const cy = centre + Math.sin(angle) * radius
        const rx = 3.5 + random() * 4.5, ry = 1.8 + random() * 2
        const rot = random() * Math.PI
        const luma = 0.45 + random() * 0.55
        const cos = Math.cos(rot), sin = Math.sin(rot)
        const reach = Math.ceil(Math.max(rx, ry)) + 1
        for (let y = Math.max(0, Math.floor(cy - reach)); y <= Math.min(size - 1, Math.ceil(cy + reach)); y++) {
            for (let x = Math.max(0, Math.floor(cx - reach)); x <= Math.min(size - 1, Math.ceil(cx + reach)); x++) {
                const dx = x - cx, dy = y - cy
                const u = (dx * cos + dy * sin) / rx, v = (-dx * sin + dy * cos) / ry
                const d = Math.hypot(u, v)
                if (d > 1) continue
                const o = (y * size + x) * 4
                // Nervura central mais escura; a borda da folha, mais clara.
                const shade = luma * (0.85 + 0.25 * d) * (Math.abs(v) < 0.12 ? 0.7 : 1)
                data[o] = Math.min(255, shade * 255)
                data[o + 1] = data[o]
                data[o + 2] = data[o]
                data[o + 3] = 255
            }
        }
    }
    const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType)
    texture.magFilter = LinearFilter
    texture.minFilter = LinearMipmapLinearFilter
    texture.generateMipmaps = true
    texture.anisotropy = 4
    texture.needsUpdate = true
    return texture
}

// ---------------------------------------------------------------------------------------------
// Materiais

const FADE_FAR = 650
const FADE_NEAR = 560

const SHRINK_GLSL = /* glsl */ `
    /** Encolhe a instância em direção ao pé, entre 560 e 650 m: a névoa já esconde o sumiço. */
    vec3 shrinkAway(vec3 world, vec3 origin) {
        float d = distance(origin, cameraPosition);
        return origin + (world - origin) * (1. - smoothstep(${FADE_NEAR.toFixed(1)}, ${FADE_FAR.toFixed(1)}, d));
    }
`

function lampMaterial(uniforms: NightUniforms, px: { value: number }): ShaderMaterial {
    return new ShaderMaterial({
        uniforms: { ...uniforms, uPx: px },
        vertexShader: /* glsl */ `
            uniform float uPx;
            attribute float aPart;
            attribute vec2 aCorner;
            varying float vPart;
            varying vec2 vCorner;
            varying vec3 vWorld;
            varying float vHeight;
            varying float vGain;
            ${GROUND_LIFT_GLSL}
            ${GROUND_LIGHT_GLSL}
            ${SHRINK_GLSL}
            void main() {
                vec3 origin = instanceMatrix[3].xyz;
                vec3 world = (instanceMatrix * vec4(position, 1.)).xyz;
                float d = distance(origin, cameraPosition);
                vGain = 1.;
                if (aPart > 1.5) {
                    // Reflexo no asfalto molhado: mancha esticada para a câmera, sob a lâmpada.
                    vec2 towards = normalize(cameraPosition.xz - world.xz + 1e-4);
                    float flat_ = length(cameraPosition.xz - world.xz);
                    float length_ = clamp(max(flat_ * 8.4 / (max(cameraPosition.y, .5) + 8.4), 3. + d * .02), 3., ${LAMP_REFLECTION.toFixed(1)});
                    float wide = .45 + d * uPx * 1.6;
                    world.xz += towards * (aCorner.y * .5 + .5) * length_ + vec2(-towards.y, towards.x) * aCorner.x * wide;
                    world.y = 5.5 * groundLift(distance(vec3(world.x, 0., world.z), cameraPosition));
                    vGain = 1. / (1. + d * .004);
                } else if (aPart > .5) {
                    // Brilho: quadro voltado para a câmera, de tamanho mínimo em pixels.
                    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
                    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
                    world += (right * aCorner.x + up * aCorner.y) * (1.3 + d * uPx * 2.6);
                }
                world = shrinkAway(world, origin);
                vPart = aPart;
                vCorner = aCorner;
                vWorld = world;
                vHeight = position.y;
                gl_Position = aPart > 1.5 ? projectGroundLight(world, uPx) : projectionMatrix * viewMatrix * vec4(world, 1.);
            }
        `,
        fragmentShader: /* glsl */ `
            ${NIGHT_GLSL}
            varying float vPart;
            varying vec2 vCorner;
            varying vec3 vWorld;
            varying float vHeight;
            varying float vGain;
            void main() {
                float far = length(vWorld - cameraPosition);
                float haze = 1. - exp(-pow(far * .00088, 1.7));
                if (vPart < .5) {
                    // Poste: metal escuro com um fio de luz quente por cima.
                    vec3 col = vec3(.02, .022, .03) + vec3(.2, .1, .04) * smoothstep(5., 8.6, vHeight) * .5;
                    gl_FragColor = vec4(nightHaze(col, vWorld), 1.);
                } else if (vPart < 1.5) {
                    float r2 = dot(vCorner, vCorner);
                    // Núcleo quente e um halo dourado largo.
                    float glow = (exp(-4. * r2) * .42 + exp(-20. * r2) * .8 + exp(-130. * r2) * 1.7) * (1. - smoothstep(.6, 1., r2));
                    // Pré-multiplicado com alfa 0: soma luz sem escurecer o que está atrás.
                    gl_FragColor = vec4(vec3(1., .52, .15) * glow * (1.5 - haze), 0.);
                } else {
                    float v = vCorner.y * .5 + .5;
                    float shape = exp(-vCorner.x * vCorner.x * (4. + 6. * v)) * (1. - smoothstep(.5, 1., abs(vCorner.x))) * pow(1. - v, 1.3) * smoothstep(0., .08, v);
                    gl_FragColor = vec4(vec3(1., .52, .16) * shape * .8 * vGain * (1.3 - haze), 0.);
                }
                ${NIGHT_OUTPUT}
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        blendSrcAlpha: OneFactor,
        blendDstAlpha: OneMinusSrcAlphaFactor,
    })
}

function treeMaterial(uniforms: NightUniforms, leaf: DataTexture): ShaderMaterial {
    return new ShaderMaterial({
        uniforms: { ...uniforms, uLeaf: { value: leaf } },
        vertexShader: /* glsl */ `
            uniform float uTime;
            attribute float aPart;
            attribute vec4 aLobe;
            varying vec2 vUv;
            varying vec4 vLobe;
            varying vec3 vLocal;
            varying float vPart;
            varying vec3 vWorld;
            varying vec3 vTint;
            varying vec3 vCard;
            varying vec3 vRel;
            varying vec3 vLamp;
            ${SHRINK_GLSL}
            void main() {
                vec3 origin = instanceMatrix[3].xyz;
                vec3 world = (instanceMatrix * vec4(position, 1.)).xyz;
                // Brisa leve na copa; parada quando o movimento é reduzido (uTime fica em 0).
                float sway = smoothstep(3., 11., position.y) * .1;
                world.xz += sway * vec2(sin(uTime * 1.1 + origin.x * .31), cos(uTime * .9 + origin.z * .27));
                world = shrinkAway(world, origin);
                vUv = uv;
                vLobe = aLobe;
                vLocal = position;
                vPart = aPart;
                vWorld = world;
                vTint = instanceColor;
                vCard = normalize(mat3(instanceMatrix) * normal);
                vRel = mat3(instanceMatrix) * (position - aLobe.xyz);
                // A lâmpada mais próxima vem junto da cor: metros inteiros e, na fração, o ângulo.
                float away = floor(instanceColor.z), turn = fract(instanceColor.z) * 6.2831853;
                vLamp = origin + vec3(cos(turn) * away, ${(LAMP_HEIGHT - 0.4).toFixed(1)}, sin(turn) * away);
                gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
            }
        `,
        fragmentShader: /* glsl */ `
            ${NIGHT_GLSL}
            uniform sampler2D uLeaf;
            varying vec2 vUv;
            varying vec4 vLobe;
            varying vec3 vLocal;
            varying float vPart;
            varying vec3 vWorld;
            varying vec3 vTint;
            varying vec3 vCard;
            varying vec3 vRel;
            varying vec3 vLamp;
            void main() {
                float far = length(vWorld - cameraPosition);
                vec3 col;
                if (vPart > .5) {
                    col = vec3(.03, .02, .016) * (.6 + 1.6 * (1. - smoothstep(2., 5., vLocal.y)));
                } else {
                    vec4 leaf = texture2D(uLeaf, vUv);
                    // Com os mipmaps a folhagem afina: o corte desce com a distância.
                    float cut = mix(.5, .26, smoothstep(30., 260., far));
                    // Cartão visto de lado vira um risco: some aos poucos em vez de espetar a copa.
                    float flat_ = abs(dot(normalize(cameraPosition - vWorld), normalize(vCard)));
                    if (leaf.a * smoothstep(.08, .4, flat_) < cut) discard;
                    vec3 rel = vLocal - vLobe.xyz;
                    vec3 n = normalize(vRel + vec3(0., .001, 0.));
                    float inner = smoothstep(.15, 1.05, length(rel) / vLobe.w);
                    // A lâmpada mais próxima acende as folhas viradas para ela e atravessa as outras.
                    vec3 toLamp = vLamp - vWorld;
                    float gap = length(toLamp);
                    float wrap = clamp(dot(n, toLamp / max(gap, .1)) * .6 + .5, .12, 1.);
                    float lit = wrap / (1. + gap * gap * .045);
                    // O chão claro devolve um pouco de luz à parte de baixo da copa.
                    float below = (1. - smoothstep(-.8, .4, n.y)) * (1. - smoothstep(4.5, 10., vLocal.y));
                    float above = smoothstep(-.3, 1., n.y);
                    vec3 green = mix(vec3(.05, .082, .023), vec3(.086, .112, .025), vTint.y);
                    vec3 purple = vec3(.2, .085, .46);
                    vec3 body = mix(green, purple, vTint.x) * (.3 + 1.2 * leaf.r * leaf.r);
                    vec3 light = vec3(.34, .4, .56) * (.35 + .9 * above) + vec3(1., .6, .2) * (lit * 9. + below * .9);
                    col = body * light * (.35 + .65 * inner);
                }
                gl_FragColor = vec4(nightHaze(col, vWorld), 1.);
                ${NIGHT_OUTPUT}
            }
        `,
        side: DoubleSide,
    })
}

// ---------------------------------------------------------------------------------------------
// Setores

export const SECTOR_SIZE = 200
/** Comprimento máximo do reflexo de um poste no asfalto, em metros. */
const LAMP_REFLECTION = 70
/** Distância, em metros, a partir da qual o setor inteiro é escondido. */
export const SECTOR_HIDE = FADE_FAR + 20

interface Sector {
    readonly meshes: readonly InstancedMesh[]
    readonly cx: number
    readonly cy: number
    readonly cz: number
    readonly radius: number
}

export interface StreetLifeLayer extends NightLayer {
    readonly plan: StreetLifePlan
    readonly sectors: readonly { readonly meshes: readonly InstancedMesh[]; readonly visible: boolean }[]
}

const NO_LAMP = 60

/**
 * Lâmpada mais próxima da árvore num número só: a parte inteira é a distância em metros e a
 * fração, o ângulo no plano do chão. Sem poste na via, fica longe demais para iluminar.
 */
export function lampBearing(tree: Pick<Tree, 'x' | 'z'>, lamps: readonly Lamp[] = []): number {
    let near = NO_LAMP, angle = 0
    for (const lamp of lamps) {
        const dx = lamp.x + Math.cos(lamp.yaw) * LAMP_REACH - tree.x
        const dz = lamp.z - Math.sin(lamp.yaw) * LAMP_REACH - tree.z
        const away = Math.hypot(dx, dz)
        if (away >= near) continue
        near = away
        angle = Math.atan2(dz, dx) / (Math.PI * 2)
    }
    return Math.floor(near) + Math.min(angle - Math.floor(angle), 0.999)
}

/** Agrupa por setor de 200 m e cria uma InstancedMesh por tipo e setor, cada uma com sua esfera. */
function buildSectors<T extends { x: number; z: number }>(
    items: readonly T[],
    group: Group,
    make: (list: T[]) => InstancedMesh,
    /** Quanto o desenho se estende além das instâncias, em metros: o shader estica os reflexos. */
    spill = 0,
): Sector[] {
    const cells = new Map<string, T[]>()
    for (const item of items) {
        const key = `${Math.floor(item.x / SECTOR_SIZE)},${Math.floor(item.z / SECTOR_SIZE)}`
        const list = cells.get(key)
        if (list) list.push(item)
        else cells.set(key, [item])
    }
    return [...cells.values()].map((list) => {
        const mesh = make(list)
        mesh.computeBoundingSphere()
        const sphere = mesh.boundingSphere
        group.add(mesh)
        const radius = sphere?.radius ?? 0
        if (sphere) sphere.radius += spill
        return { meshes: [mesh], cx: sphere?.center.x ?? 0, cy: sphere?.center.y ?? 0, cz: sphere?.center.z ?? 0, radius }
    })
}

/** Postes com brilho e árvores com copa de folhas, em setores que se escondem longe do jogador. */
export function createStreetLife(
    network: StreetNetwork,
    index: Pick<CityIndex, 'clearance'>,
    uniforms: NightUniforms,
): StreetLifeLayer {
    const plan = planStreetLife(network, index)
    const group = new Group()
    const px = { value: 0.0014 }
    const lampGeo = lampGeometry()
    const treeGeo = treeGeometry()
    const leaf = leafTexture()
    const lampMat = lampMaterial(uniforms, px)
    const treeMat = treeMaterial(uniforms, leaf)
    const matrix = new Matrix4(), quaternion = new Quaternion(), position = new Vector3(), scale = new Vector3()
    const axis = new Vector3(0, 1, 0)

    const lampSectors = buildSectors(plan.lamps, group, (list) => {
        const mesh = new InstancedMesh(lampGeo, lampMat, list.length)
        list.forEach((lamp, i) => {
            quaternion.setFromAxisAngle(axis, lamp.yaw)
            mesh.setMatrixAt(i, matrix.compose(position.set(lamp.x, 0, lamp.z), quaternion, scale.set(1, 1, 1)))
        })
        // Por cima do horizonte distante, que é pintado depois do céu.
        mesh.renderOrder = 13
        return mesh
    }, LAMP_REFLECTION + 5)
    const color = new Color()
    const lampsByCorridor = new Map<number, Lamp[]>()
    for (const lamp of plan.lamps) {
        const list = lampsByCorridor.get(lamp.corridor)
        if (list) list.push(lamp)
        else lampsByCorridor.set(lamp.corridor, [lamp])
    }
    const treeSectors = buildSectors(plan.trees, group, (list) => {
        const mesh = new InstancedMesh(treeGeo, treeMat, list.length)
        list.forEach((tree, i) => {
            quaternion.setFromAxisAngle(axis, tree.yaw)
            const stretch = 0.9 + tree.seed * 0.25
            scale.set((tree.radius / TREE_RADIUS) * stretch, tree.height / TREE_HEIGHT, (tree.radius / TREE_RADIUS) / stretch)
            mesh.setMatrixAt(i, matrix.compose(position.set(tree.x, 0, tree.z), quaternion, scale))
            // x: jacarandá; y: variação do verde; z: onde está a lâmpada que ilumina a copa.
            mesh.setColorAt(i, color.setRGB(tree.jacaranda ? 1 : 0, (tree.seed * 7.3) % 1, lampBearing(tree, lampsByCorridor.get(tree.corridor))))
        })
        return mesh
    })
    const sectors = [...lampSectors, ...treeSectors]

    return {
        object: group,
        plan,
        get sectors() {
            return sectors.map((sector) => ({ meshes: sector.meshes, visible: sector.meshes[0]?.visible ?? false }))
        },
        update({ position: at, camera }) {
            px.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / 900
            for (const sector of sectors) {
                const visible = Math.hypot(sector.cx - at.x, sector.cy - at.y, sector.cz - at.z) - sector.radius < SECTOR_HIDE
                for (const mesh of sector.meshes) mesh.visible = visible
            }
        },
        dispose() {
            for (const sector of sectors) for (const mesh of sector.meshes) mesh.dispose()
            lampGeo.dispose()
            treeGeo.dispose()
            lampMat.dispose()
            treeMat.dispose()
            leaf.dispose()
        },
    }
}
