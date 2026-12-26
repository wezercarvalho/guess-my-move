import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, ShaderMaterial } from 'three'

import { NIGHT_GLSL, NIGHT_OUTPUT, type NightLayer, type NightUniforms, glslColor } from './atmosphere.js'
import { type Corridor, STREET, type StreetNetwork, pointAt } from './streetNetwork.js'

/** Dados de uma malha de chão: posição `x, 0, z`, uv em metros (através, ao longo) e `aInfo`. */
export interface GroundMesh {
    position: number[]
    uv: number[]
    info: number[]
    lift: number[]
    index: number[]
}

/** Marca do trecho: -1 é o tampão do cruzamento; 0 a 3 são bits “começa/termina num cruzamento”. */
const PLUG = -1

function emptyMesh(): GroundMesh {
    return { position: [], uv: [], info: [], lift: [], index: [] }
}

/** Maior trecho reto da fita, em metros: a altura cresce com a distância e é medida só nos vértices. */
export const RIBBON_STEP = 15

/** Posições onde a fita é cortada: as pontas, as quinas da polilinha e pontos entre elas. */
function samples(corridor: Corridor, from: number, to: number): number[] {
    const corners = [from, ...corridor.cum.filter((s) => s > from + 0.05 && s < to - 0.05), to]
    return corners.flatMap((s, i) => {
        const next = corners[i + 1]
        if (next === undefined) return [s]
        const steps = Math.max(1, Math.ceil((next - s) / RIBBON_STEP))
        return Array.from({ length: steps }, (_, step) => s + ((next - s) * step) / steps)
    })
}

/**
 * Adiciona uma fita de `from` a `to` ao longo da via: `half` metros para cada lado. As quinas usam
 * a direção média dos dois segmentos (com limite), para a fita não rachar nas curvas leves.
 */
export function addRibbon(
    mesh: GroundMesh,
    corridor: Corridor,
    from: number,
    to: number,
    half: number,
    info: readonly [number, number, number, number],
    lift: number,
): void {
    const base = mesh.position.length / 3
    const list = samples(corridor, from, to)
    list.forEach((s, k) => {
        const here = pointAt(corridor, s)
        let nx = -here.dz, nz = here.dx, scale = 1
        const joint = corridor.cum.indexOf(s)
        if (k > 0 && k < list.length - 1 && joint > 0) {
            const before = pointAt(corridor, s - 0.01)
            const after = pointAt(corridor, s + 0.01)
            const mx = -(before.dz + after.dz), mz = before.dx + after.dx
            const length = Math.hypot(mx, mz) || 1
            nx = mx / length
            nz = mz / length
            scale = 1 / Math.max(nx * -before.dz + nz * before.dx, 0.6)
        }
        const along = s - from
        const reach = half * scale
        // Esquerda (u negativo) e direita (u positivo) da direção de tráfego.
        mesh.position.push(here.x - nx * reach, 0, here.z - nz * reach, here.x + nx * reach, 0, here.z + nz * reach)
        mesh.uv.push(-half, along, half, along)
        mesh.info.push(...info, ...info)
        mesh.lift.push(lift, lift)
    })
    for (let k = 0; k + 1 < list.length; k++) {
        const a = base + k * 2
        mesh.index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
}

/**
 * Altura relativa da camada de uma via. Vias sobrepostas (trechos duplicados no mapa) brigariam no
 * z-buffer e deixariam o asfalto xadrez: quanto mais larga, mais alto, e uma sempre vence a outra.
 */
function layerOf(corridor: Corridor, base: number, spread: number): number {
    return base + spread * Math.min(Math.max((corridor.width - 6) / 10, 0), 1) + (corridor.id % 4) * 0.02
}

/** Monta as três malhas do chão: calçadas, asfalto dos trechos e tampões dos cruzamentos. */
export function buildGroundMeshes(network: StreetNetwork): { sidewalk: GroundMesh; asphalt: GroundMesh; plug: GroundMesh } {
    const sidewalk = emptyMesh(), asphalt = emptyMesh(), plug = emptyMesh()
    for (const corridor of network.corridors) {
        const hw = corridor.width / 2
        addRibbon(sidewalk, corridor, 0, corridor.length, hw + STREET.sidewalk, [hw, corridor.length, 0, 0], layerOf(corridor, 1, 0.8))
    }
    for (const span of network.spans) {
        const corridor = network.corridors[span.corridor]
        if (!corridor) continue
        const hw = corridor.width / 2
        const flags = (span.startsAtCrossing ? 1 : 0) + (span.endsAtCrossing ? 2 : 0)
        addRibbon(asphalt, corridor, span.from, span.to, hw + STREET.kerb, [hw, span.to - span.from, flags, span.from], layerOf(corridor, 2, 1.3))
    }
    for (const item of network.plugs) {
        const corridor = network.corridors[item.corridor]
        if (!corridor) continue
        addRibbon(plug, corridor, item.from, item.to, corridor.width / 2, [corridor.width / 2, item.to - item.from, PLUG, item.from], layerOf(corridor, 4, 1.3))
    }
    return { sidewalk, asphalt, plug }
}

function toGeometry(mesh: GroundMesh): BufferGeometry {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(mesh.position), 3))
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(mesh.uv), 2))
    geometry.setAttribute('aInfo', new BufferAttribute(new Float32Array(mesh.info), 4))
    geometry.setAttribute('aLift', new BufferAttribute(new Float32Array(mesh.lift), 1))
    geometry.setIndex(new BufferAttribute(new Uint32Array(mesh.index), 1))
    return geometry
}

/** Elevação, em metros por camada, que cresce com a distância; tudo sobre o asfalto usa a mesma. */
export const GROUND_LIFT_GLSL = /* glsl */ `
    float groundLift(float d) {
        return .01 + d * .0003;
    }
`

/**
 * Projeta uma luz pousada no chão. O asfalto é adiantado no z-buffer por alguns pixels
 * (`polygonOffset`), e longe isso vale dezenas de metros: a luz avança mais que ele na direção da
 * câmera, só na profundidade, senão os reflexos sumiriam sob a própria rua.
 */
export const GROUND_LIGHT_GLSL = /* glsl */ `
    vec4 projectGroundLight(vec3 world, float px) {
        vec3 toEye = cameraPosition - world;
        float d = max(length(toEye), .01);
        float pull = min(.2 + 7. * d * d * px / max(toEye.y, 1.), d * .5);
        vec4 clip = projectionMatrix * viewMatrix * vec4(world, 1.);
        clip.z += projectionMatrix[3][2] * (d / (d - pull) - 1.);
        return clip;
    }
`

const GROUND_VERTEX = /* glsl */ `
    ${GROUND_LIFT_GLSL}
    attribute vec4 aInfo;
    attribute float aLift;
    varying vec2 vUv;
    varying vec4 vInfo;
    varying vec3 vWorld;
    void main() {
        vUv = uv;
        vInfo = aInfo;
        vec3 p = position;
        // As camadas sobem com a distância: a precisão do z-buffer cai e o asfalto sumiria sob a calçada.
        p.y += aLift * groundLift(distance(p, cameraPosition));
        vWorld = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }
`

const LAMP_GLSL = /* glsl */ `
    const float LAMP_GAP = ${STREET.lampGap.toFixed(1)};
    const float LAMP_PHASE = ${STREET.lampPhase.toFixed(1)};
    const vec3 WARM = vec3(1., .58, .24);

    /** Luz dos dois postes mais próximos (lados alternados); longe, vira a média para não cintilar. */
    float lampLight(float u, float s, float hw, float sigmaS, float sigmaU, float fs) {
        float k0 = floor((s - LAMP_PHASE) / LAMP_GAP);
        float sum = 0.;
        for (int i = 0; i < 2; i++) {
            float k = k0 + float(i);
            float ds = s - LAMP_PHASE - k * LAMP_GAP;
            float side = mod(k, 2.) < .5 ? 1. : -1.;
            float du = u - side * (hw + 1.);
            sum += exp(-ds * ds / (2. * sigmaS * sigmaS) - du * du / (2. * sigmaU * sigmaU));
        }
        float meanS = sigmaS * 2.5066 / (2. * LAMP_GAP);
        float a = u - (hw + 1.), b = u + (hw + 1.);
        float mean = meanS * (exp(-a * a / (2. * sigmaU * sigmaU)) + exp(-b * b / (2. * sigmaU * sigmaU)));
        return mix(sum, mean, smoothstep(2., 9., fs));
    }
`

const ASPHALT_FRAGMENT = /* glsl */ `
    ${NIGHT_GLSL}
    ${LAMP_GLSL}
    varying vec2 vUv;
    varying vec4 vInfo;
    varying vec3 vWorld;

    /** Traço tracejado com borda suave; longe, vira a cobertura média. */
    float dashed(float s, float on, float period, float fs) {
        float x = mod(s, period);
        float c = min(band(x, 0., on, fs) + band(x, period, period + on, fs), 1.);
        return mix(c, on / period, smoothstep(.25 * on, .8 * on, fs));
    }

    /** Faixa de pedestres: listras paralelas ao tráfego, de 0,7 a 3,7 m da borda do cruzamento. */
    float zebra(float d, float u, float hw, float fd, float fu) {
        float tri = abs(fract(u + hw) - .5);
        float bars = mix(band(tri, .25, .6, fu), .5, smoothstep(.25, .7, fu));
        return band(d, .7, 3.7, fd) * band(abs(u), -1., hw - .6, fu) * bars;
    }

    void main() {
        float u = vUv.x, a = vUv.y;
        float hw = vInfo.x, len = vInfo.y, flag = vInfo.z, s = vInfo.w + a;
        bool plug = flag < -.5;
        // O varying chega com ruído de ponto flutuante: arredonda antes de decodificar os bits.
        float bits = floor(flag + .5);
        float atStart = plug ? 0. : mod(bits, 2.);
        float atEnd = plug ? 0. : step(1.5, bits);
        float fu = max(fwidth(u), 1e-4), fa = max(fwidth(a), 1e-4);

        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 V = toEye / dist;

        float blotch = texture2D(uNoise, vWorld.xz * .031).g;
        float grain = texture2D(uNoise, vWorld.xz * .55).b;
        float pool = plug ? .32 : lampLight(u, s, hw, 6.5, 5.5, fa);
        vec3 lampTint = WARM * pool;

        vec3 asphalt = ${glslColor('#1d2230')} * (.55 + .5 * blotch) * (.8 + .4 * grain);
        vec3 col = asphalt * (.8 + 7. * lampTint) + vec3(.012, .011, .014);

        float dEdge = min(atStart > .5 ? a : 1e4, atEnd > .5 ? len - a : 1e4);
        float absU = abs(u);

        // Faixa de ônibus: a de fora do lado direito, nas vias largas.
        float bus = hw >= 6.5 && !plug ? band(u, hw * .5 + .07, hw + 2., fu) : 0.;
        col = mix(col, ${glslColor('#4c0c10')} * (1. + 1.7 * lampTint) * (.9 + .2 * blotch), bus * .92);

        float kerbZone = plug ? 0. : smoothstep(hw - .02, hw + .02, absU);
        float paint = 0.;
        if (!plug) {
            float nearEnd = smoothstep(3.9, 4.3, dEdge);
            float dashFree = smoothstep(6., 9., dEdge);
            float edge = hw >= 3.5 ? band(absU, hw - .55, hw - .4, fu) * smoothstep(.5, .9, dEdge) : 0.;
            float centre = hw >= 5.3 ? band(absU, .08, .2, fu) : (hw >= 3.5 ? band(absU, 0., .07, fu) * dashed(s, 3., 9., fa) * dashFree : 0.);
            float divide = 0.;
            if (hw >= 5.3) {
                float line = band(absU, hw * .5 - .06, hw * .5 + .06, fu);
                divide = (u > 0. && hw >= 6.5) ? line * nearEnd : line * dashed(s, 4., 12., fa) * dashFree;
            }
            paint = max(max(edge, centre * (hw >= 5.3 ? nearEnd : 1.)), divide);

            float zebraMask = max(atStart * zebra(a, u, hw, fa, fu), atEnd * zebra(len - a, u, hw, fa, fu));
            // Retranca antes da faixa, só na meia pista de quem se aproxima (mão direita).
            float stopStart = atStart * band(a, 4.5, 5., fa) * band(-u, .15, hw - .5, fu);
            float stopEnd = atEnd * band(len - a, 4.5, 5., fa) * band(u, .15, hw - .5, fu);
            paint = max(paint, max(zebraMask, max(stopStart, stopEnd)));
        }

        float paintLit = .3 + .85 * clamp(pool * 1.5, 0., 1.);
        col = mix(col, ${glslColor('#9a9a92')} * paintLit * (.85 + .3 * grain), paint * .9);

        // Meio-fio: topo claro e valeta escura logo antes.
        if (!plug) {
            float gutter = band(absU, hw - .3, hw, fu);
            float top = band(absU, hw, hw + ${STREET.kerb.toFixed(2)} + .1, fu);
            col = mix(col, col * .55, gutter * .7);
            col = mix(col, ${glslColor('#4a4540')} * (.6 + 3. * lampTint), top * kerbZone);
        }

        // Asfalto molhado: o céu refletido, mais forte quanto mais rasante a visada.
        vec2 ripple = vec2(texture2D(uNoise, vWorld.xz * .043).g, texture2D(uNoise, vWorld.xz * .043 + .37).g) - .5;
        vec3 N = normalize(vec3(ripple.x * .04, 1., ripple.y * .04));
        vec3 R = reflect(-V, N);
        float cosv = clamp(dot(N, V), 0., 1.);
        float fres = .03 + .97 * pow(1. - cosv, 4.5);
        vec3 mirror = skyTone(normalize(vec3(R.x, max(R.y, .03), R.z)));
        float wet = (1. - .75 * paint) * (1. - .4 * bus);
        col += mirror * fres * wet * .34;

        // Reflexo alongado das lâmpadas: manchas esticadas na direção da visada.
        vec2 vh = V.xz / max(length(V.xz), 1e-3);
        float along = dot(vWorld.xz, vh), across = dot(vWorld.xz, vec2(-vh.y, vh.x));
        float streak = texture2D(uNoise, vec2(across * .04, along * .02)).a;
        float glare = pow(1. - cosv, 2.2);
        float narrow = plug ? 0. : lampLight(u, s, hw, 2.4, 1.7, fa);
        col += WARM * (narrow * 1.5 + pool * .45) * glare * (.2 + 1.3 * streak * streak) * (1. - .6 * paint);

        // Reflexos largos e suaves das vitrines e dos prédios acesos, esticados ao longo da pista.
        float lane = texture2D(uNoise, vec2(u * .07 + .3, s * .012)).a;
        col += WARM * (.02 + .15 * lane * lane) * (.5 + .5 * (1. - cosv)) * clamp(hw / 7., .35, 1.) * (1. - .8 * paint) * (plug ? .6 : 1.);

        // O rio quente das avenidas longe: lâmpadas e faróis somados num brilho contínuo.
        col += WARM * .045 * smoothstep(40., 500., dist) * (1. - cosv) * clamp(hw / 7., .4, 1.);

        gl_FragColor = vec4(nightHaze(col, vWorld), 1.);
        ${NIGHT_OUTPUT}
    }
`

const SIDEWALK_FRAGMENT = /* glsl */ `
    ${NIGHT_GLSL}
    ${LAMP_GLSL}
    varying vec2 vUv;
    varying vec4 vInfo;
    varying vec3 vWorld;

    /** Cobertura das juntas de um piso com células de cell metros; longe, a média. */
    float joints(vec2 p, float cell, float width) {
        vec2 g = p / cell;
        vec2 f = max(fwidth(g), 1e-4);
        vec2 d = abs(fract(g + .5) - .5);
        vec2 line = 1. - vec2(band(d.x, width / cell, .6, f.x), band(d.y, width / cell, .6, f.y));
        float blur = smoothstep(.15, .5, max(f.x, f.y));
        return mix(max(line.x, line.y), 4. * width / cell, blur);
    }

    void main() {
        float u = vUv.x, s = vUv.y;
        float hw = vInfo.x;
        float fs = max(fwidth(s), 1e-4);
        float depth = abs(u) - hw;
        float pool = lampLight(u, s, hw, 7., 5., fs);

        float blotch = texture2D(uNoise, vWorld.xz * .05).g;
        float grain = texture2D(uNoise, vWorld.xz * .8).b;
        vec3 stone = ${glslColor('#7a6c5c')} * (.7 + .6 * blotch) * (.82 + .3 * grain);
        stone *= 1. - .45 * joints(vWorld.xz, .55, .012);
        stone *= 1. - .3 * joints(vWorld.xz + vec2(.3, .1), 2.2, .02);

        // Luz dos postes mais a que escorre das vitrines, mais forte junto aos prédios.
        float shop = smoothstep(.8, ${STREET.sidewalk.toFixed(1)}, depth);
        vec3 light = vec3(.3, .31, .42) + WARM * (pool * 5.5 + .4 + .38 * shop);
        vec3 col = stone * light;

        vec3 V = normalize(cameraPosition - vWorld);
        float fres = .02 + .5 * pow(1. - clamp(V.y, 0., 1.), 5.);
        col += skyTone(normalize(vec3(-V.x, max(V.y, .05), -V.z))) * fres * .22;

        gl_FragColor = vec4(nightHaze(col, vWorld), 1.);
        ${NIGHT_OUTPUT}
    }
`

const BASE_FRAGMENT = /* glsl */ `
    ${NIGHT_GLSL}
    varying vec3 vWorld;

    float joints(vec2 p, float cell, float width) {
        vec2 g = p / cell;
        vec2 f = max(fwidth(g), 1e-4);
        vec2 d = abs(fract(g + .5) - .5);
        vec2 line = 1. - vec2(band(d.x, width / cell, .6, f.x), band(d.y, width / cell, .6, f.y));
        return mix(max(line.x, line.y), 4. * width / cell, smoothstep(.15, .5, max(f.x, f.y)));
    }

    void main() {
        float blotch = texture2D(uNoise, vWorld.xz * .0042).g;
        float mid = texture2D(uNoise, vWorld.xz * .03).g;
        float fine = texture2D(uNoise, vWorld.xz * .8).b;
        // Piso dos quarteirões: o mesmo pavimento das calçadas, só mais escuro e menos iluminado.
        vec3 stone = ${glslColor('#6a5e50')} * (.6 + .6 * blotch) * (.75 + .5 * mid) * (.82 + .3 * fine);
        stone *= 1. - .4 * joints(vWorld.xz, .55, .012);
        stone *= 1. - .3 * joints(vWorld.xz + vec2(.3, .1), 2.2, .02);
        vec3 col = stone * (vec3(.28, .29, .4) + vec3(1., .58, .24) * (.3 + .25 * smoothstep(.35, .8, mid)));
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = .02 + .6 * pow(1. - clamp(V.y, 0., 1.), 5.);
        col += skyTone(normalize(vec3(-V.x, max(V.y, .05), -V.z))) * fres * .2;
        gl_FragColor = vec4(nightHaze(col, vWorld), 1.);
        ${NIGHT_OUTPUT}
    }
`

const BASE_VERTEX = /* glsl */ `
    varying vec3 vWorld;
    void main() {
        vWorld = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
    }
`

function groundMaterial(
    uniforms: NightUniforms,
    fragmentShader: string,
    layer: number,
): ShaderMaterial {
    return new ShaderMaterial({
        uniforms: { ...uniforms },
        vertexShader: GROUND_VERTEX,
        fragmentShader,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -layer,
        polygonOffsetUnits: -layer * 2,
    })
}

/** Chão da cidade: terreno de base, calçadas, asfalto e cruzamentos, tudo geometria de verdade. */
export function createRoadSurface(network: StreetNetwork, uniforms: NightUniforms): NightLayer {
    const group = new Group()
    const parts = buildGroundMeshes(network)
    const geometries: BufferGeometry[] = []
    const materials: ShaderMaterial[] = []
    const add = (geometry: BufferGeometry, material: ShaderMaterial, order: number) => {
        geometries.push(geometry)
        materials.push(material)
        const mesh = new Mesh(geometry, material)
        mesh.frustumCulled = false
        mesh.renderOrder = order
        group.add(mesh)
    }

    const size = 8000
    const base = new BufferGeometry()
    base.setAttribute(
        'position',
        new BufferAttribute(new Float32Array([-size, 0, -size, size, 0, -size, -size, 0, size, size, 0, size]), 3),
    )
    base.setIndex([0, 2, 1, 1, 2, 3])
    const baseMaterial = new ShaderMaterial({
        uniforms: { ...uniforms },
        vertexShader: BASE_VERTEX,
        fragmentShader: BASE_FRAGMENT,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 2,
    })
    add(base, baseMaterial, 0)
    add(toGeometry(parts.sidewalk), groundMaterial(uniforms, SIDEWALK_FRAGMENT, 1), 1)
    add(toGeometry(parts.asphalt), groundMaterial(uniforms, ASPHALT_FRAGMENT, 2), 2)
    add(toGeometry(parts.plug), groundMaterial(uniforms, ASPHALT_FRAGMENT, 3), 3)

    return {
        object: group,
        dispose() {
            for (const geometry of geometries) geometry.dispose()
            for (const material of materials) material.dispose()
        },
    }
}
