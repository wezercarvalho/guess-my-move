import { type ActiveWeb } from '@guess-my-move/swing'
import {
    BufferGeometry,
    Float32BufferAttribute,
    DoubleSide,
    Group,
    Mesh,
    NormalBlending,
    PlaneGeometry,
    ShaderMaterial,
    Uint16BufferAttribute,
    Vector2,
    Vector3,
} from 'three'

import { NIGHT_GLSL, NIGHT_OUTPUT, type NightLayer, type NightUniforms } from './atmosphere.js'

export interface NightWebs extends NightLayer {
    /** Chamado a cada quadro para os três lados (0 a 2); sem teia, some. `from` é o pulso. */
    show(slot: number, web: ActiveWeb | undefined, from: Vector3): void
}

/** Divisões ao longo da fita: o suficiente para a barriga da corda e a onda suave. */
export const RIBBON_SEGMENTS = 48
const SLOTS = 3
/** A teia sai do pulso e chega à âncora neste tempo; só depois aparece a explosão de fios. */
export const LAUNCH_MS = 90
const POP_MS = 160
/** A tensão (soltinha → esticada) muda em cerca de 80 ms, sem estalo ao fechar o punho. */
const TENSION_MS = 80
const ANCHOR_MOVED = 0.05

/** Largura total da fita, em múltiplos da largura do corpo trançado: o resto é brilho. */
const ENVELOPE = 1.5

/** Fita 2 × (n + 1): x = posição ao longo (0 a 1), y = lado (-1 ou 1). Compartilhada pelos três lados. */
function ribbonGeometry(): BufferGeometry {
    const positions: number[] = []
    const indices: number[] = []
    for (let i = 0; i <= RIBBON_SEGMENTS; i++) {
        positions.push(i / RIBBON_SEGMENTS, -1, 0, i / RIBBON_SEGMENTS, 1, 0)
    }
    for (let i = 0; i < RIBBON_SEGMENTS; i++) {
        const a = i * 2
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geometry.setIndex(new Uint16BufferAttribute(indices, 1))
    return geometry
}

const RIBBON_VERTEX = /* glsl */ `
    uniform float uTime;
    uniform vec3 uFrom;
    uniform vec3 uTo;
    uniform float uLaunch;
    uniform float uTension;
    uniform float uSeed;
    uniform vec2 uViewport;
    varying float vMeters;
    varying float vAcross;
    varying float vBodyPx;
    varying float vRealPx;
    varying float vS;

    const float NEAR = .12;
    const float ENVELOPE = ${ENVELOPE.toFixed(1)};

    // Eixo da corda: reta do pulso à âncora, com uma barriga pequena e uma onda lenta quando frouxa.
    vec3 axisAt(float s, vec3 d, vec3 side, float len) {
        float arc = 4. * s * (1. - s);
        float slack = 1. - uTension;
        vec3 p = uFrom + d * s;
        p.y -= min(.022 * len, 1.4) * slack * arc;
        p += side * (.03 * min(len * .2, 1.) * slack * arc * sin(s * len * .35 - uTime * 2.4 + uSeed));
        return p;
    }

    // Aproxima do olho só a profundidade (a posição na tela não muda): a ponta não afunda na parede.
    vec3 lifted(vec3 pv, float s) {
        float len = max(length(pv), .1);
        return pv * max(1. - .45 * smoothstep(.75, 1., s) / len, .5);
    }

    void hide() {
        vMeters = 0.; vAcross = 0.; vBodyPx = 1.; vRealPx = 0.; vS = 0.;
        gl_Position = vec4(2., 2., 2., 1.);
    }

    void main() {
        vec3 d = uTo - uFrom;
        float len = max(length(d), .05);
        vec3 side = cross(d / len, vec3(0., 1., 0.));
        float sideLength = length(side);
        side = sideLength > .02 ? side / sideLength : vec3(1., 0., 0.);

        // Recorta no plano próximo: a âncora pode estar atrás da câmera.
        float za = -(viewMatrix * vec4(uFrom, 1.)).z - NEAR;
        float zb = -(viewMatrix * vec4(uTo, 1.)).z - NEAR;
        if (za < 0. && zb < 0.) { hide(); return; }
        float s0 = za < 0. ? za / (za - zb) : 0.;
        float s1 = zb < 0. ? za / (za - zb) : 1.;
        float tip = min(s1, uLaunch);
        if (tip <= s0) { hide(); return; }

        // Mais vértices perto do pulso, onde a perspectiva estica a fita pela tela.
        float s = mix(s0, tip, pow(position.x, 1.7));
        float s2 = s + .015;
        vec3 pv = (viewMatrix * vec4(axisAt(s, d, side, len), 1.)).xyz;
        vec3 qv = (viewMatrix * vec4(axisAt(s2, d, side, len), 1.)).xyz;
        pv.z = min(pv.z, -NEAR);
        qv.z = min(qv.z, -NEAR);
        pv = lifted(pv, s);
        qv = lifted(qv, s2);
        vec4 c1 = projectionMatrix * vec4(pv, 1.);
        vec4 c2 = projectionMatrix * vec4(qv, 1.);
        vec2 px1 = c1.xy / c1.w * uViewport * .5;
        vec2 px2 = c2.xy / c2.w * uViewport * .5;
        vec2 along = px2 - px1;
        float alongLength = length(along);
        // De frente para a câmera a fita vira um ponto: qualquer direção estável serve, sem NaN.
        along = alongLength > 1e-3 ? along / alongLength : vec2(0., 1.);

        float body = mix(.05, .034, s) * mix(1., .9, uTension);
        float pxPerMeter = projectionMatrix[1][1] * uViewport.y * .5 / -pv.z;
        float real = body * pxPerMeter;
        // Largura mínima na tela (2,5 px) para ler de longe; máxima de ~2% da largura, que é o que a
        // corda ocupa colada na mão (a ponta perto do pulso sai da tela).
        float bodyPx = clamp(real, 1.2, .0095 * uViewport.x);
        vec2 pixel = px1 + vec2(-along.y, along.x) * position.y * bodyPx * ENVELOPE;
        vec2 ndc = pixel * 2. / uViewport;
        gl_Position = vec4(ndc * c1.w, c1.z, c1.w);
        vMeters = s * len;
        vAcross = position.y;
        vBodyPx = bodyPx;
        vRealPx = real;
        vS = s;
    }
`

const RIBBON_FRAGMENT = /* glsl */ `
    ${NIGHT_GLSL}
    float sq(float v) { return v * v; }
    uniform float uTension;
    uniform float uSeed;
    uniform float uLaunch;
    varying float vMeters;
    varying float vAcross;
    varying float vBodyPx;
    varying float vRealPx;
    varying float vS;

    const float TAU = 6.2831853;
    const float ENVELOPE = ${ENVELOPE.toFixed(2)};

    void main() {
        // x = posição lateral em metades da largura do corpo trançado (o corpo vai de -1 a 1).
        float x = vAcross * ENVELOPE;
        float aa = .9 / vBodyPx;
        float m = vMeters + uSeed * 1.37;
        float tension = uTension;
        float amplitude = mix(1., .85, tension);
        float start = smoothstep(0., .1, vMeters);

        // Corda sólida: o miolo azul-acinzentado aparece nas frestas entre os fios.
        vec3 shadow = mix(vec3(.045, .09, .24), vec3(.09, .15, .32), tension);
        vec3 body = shadow;
        float top = -1.;
        // Seis fios torcidos no mesmo sentido, como uma corda de verdade: na tela viram listras
        // inclinadas e alongadas ao longo da corda, sem losangos. O cosseno dá o lado e o seno
        // diz qual fio está na frente; só o da frente pinta, como num z-buffer.
        float pitch = mix(1.7, 1.35, tension);
        for (int i = 0; i < 6; i++) {
            float fi = float(i);
            // Passo e fase variam devagar: a torção não é perfeita.
            float theta = m * TAU / pitch + fi * TAU / 6. + uSeed + .8 * sin(m * .9 + fi * 1.9);
            float depth = .5 + .5 * sin(theta);
            // Cada fio tem raio, espessura e brilho próprios: uns afundam, outros saltam da corda.
            float own = hash12(vec2(fi * 3.7 + 1., uSeed));
            float center = (.5 + .2 * own) * cos(theta) * amplitude;
            float width = max(.15 + .13 * own + .05 * depth, aa * 1.2);
            float t = (x - center) / width;
            float cover = clamp((1. - abs(t)) * width / aa + .5, 0., 1.);
            float roundness = sqrt(max(1. - t * t, 0.));
            // Dois filamentos finos por fio, para a corda não parecer um cano liso.
            float filament = .8 + .2 * sin(t * 7. + m * 9. + fi * 2.);
            float light = pow(roundness, 2.) * (.06 + 1.04 * depth * depth) * (.5 + .6 * own) * filament;
            vec3 strand = mix(vec3(.07, .14, .46), mix(vec3(.86, .93, 1.), vec3(1.), tension * .6), min(light, 1.));
            if (depth > top) {
                body = mix(body, strand, cover);
                if (cover > .5) top = depth;
            }
        }
        // Brilho pontual nos nós, a cada um ou dois metros.
        float bodyMaskEarly = 1. - smoothstep(.8, 1., abs(x));
        float knotCell = floor(m * .8 + uSeed);
        float knotAt = .3 + .4 * hash12(vec2(knotCell, uSeed + 3.));
        float knotOn = step(.45, hash12(vec2(knotCell, uSeed + 9.)));
        float knotPos = (fract(m * .8 + uSeed) - knotAt) / .08;
        float knot = knotOn * exp(-knotPos * knotPos) * exp(-x * x * 3.);
        // Pulsos de luz correm em direção ao jogador quando a teia puxa.
        float pulse = tension * pow(.5 + .5 * sin(vMeters * 1.15 + uTime * 9. + uSeed), 6.);
        body += vec3(.8, .9, 1.) * (knot * .5 + pulse * .5) * bodyMaskEarly;

        // Poucos fiapos finos soltos: saem do corpo, fazem uma alça e voltam.
        float fibres = 0.;
        for (int j = 0; j < 5; j++) {
            float fj = float(j);
            float phase = m / (.7 + .37 * fj) + fj * 3.1;
            float cell = floor(phase);
            float h = hash12(vec2(cell, fj * 7. + uSeed));
            float h2 = hash12(vec2(cell + 31., fj * 5. + uSeed));
            float lobe = pow(sin(3.14159 * fract(phase)), 1.5);
            float side = mod(fj, 2.) < .5 ? 1. : -1.;
            float at = side * (.75 + lobe * (.15 + .5 * h2));
            float width = max(.035, aa);
            fibres += clamp((1. - abs(x - at) / width) * width / aa + .5, 0., 1.) * step(.62, h) * lobe;
        }

        // Longe os fios não se resolvem: vira uma barra clara com a mesma largura mínima.
        float detailed = smoothstep(2., 6., vRealPx);
        vec3 average = mix(shadow, vec3(.85, .93, 1.), .55 + .25 * tension);
        body = mix(average, body, detailed);
        float bodyMask = clamp((1. - abs(x)) / aa + .5, 0., 1.) * start;
        // Halo azul discreto, só em volta do corpo.
        float halo = exp(-sq(max(abs(x) - 1., 0.) * 3.6)) * (1. - bodyMask) * start * (.34 + .16 * tension);
        float loose = fibres * detailed * start;
        // Em voo, a ponta brilha mais até a teia chegar.
        float head = uLaunch < .999 ? smoothstep(uLaunch - .14, uLaunch, vS) : 0.;
        body += vec3(.6, .8, 1.) * head;

        vec3 blue = mix(vec3(.28, .5, 1.), vec3(.6, .8, 1.), tension);
        vec3 rgb = body * bodyMask * .97 + blue * halo * .55 + vec3(.85, .93, 1.) * loose * .8;
        float alpha = clamp(bodyMask * .97 + halo * .3 + loose * .8, 0., 1.);
        gl_FragColor = vec4(rgb, alpha);
        ${NIGHT_OUTPUT}
    }
`

const BURST_VERTEX = /* glsl */ `
    uniform vec3 uAnchor;
    uniform float uPop;
    uniform vec2 uViewport;
    varying vec2 vUv;
    varying float vRadiusPx;

    void main() {
        vec3 toEye = cameraPosition - uAnchor;
        float dist = max(length(toEye), .01);
        // Puxa a explosão para perto do olho para não afundar na parede.
        vec3 center = uAnchor + toEye / dist * min(.5, dist * .2);
        vec3 pv = (viewMatrix * vec4(center, 1.)).xyz;
        if (pv.z > -.15 || uPop <= 0.) {
            vUv = vec2(0.); vRadiusPx = 1.;
            gl_Position = vec4(2., 2., 2., 1.);
            return;
        }
        float pxPerMeter = projectionMatrix[1][1] * uViewport.y * .5 / -pv.z;
        // 3,6 m de lado, nunca menos de 30 px na tela, e menor quando se está colado nela.
        float size = max(min(3.6, dist * .3), 30. / pxPerMeter) * uPop;
        pv.xy += position.xy * size;
        vUv = position.xy * 2.;
        vRadiusPx = size * .5 * pxPerMeter;
        gl_Position = projectionMatrix * vec4(pv, 1.);
    }
`

const BURST_FRAGMENT = /* glsl */ `
    ${NIGHT_GLSL}
    float sq(float v) { return v * v; }
    uniform float uSeed;
    uniform float uTension;
    varying vec2 vUv;
    varying float vRadiusPx;

    const float TAU = 6.2831853;
    const float THREADS = 9.;

    void main() {
        float r = length(vUv);
        if (r >= 1.) discard;
        float angle = atan(vUv.y, vUv.x);
        // Dobra o ângulo por senos inteiros: continua fechado no círculo e os fios ficam irregulares.
        float bent = angle + .38 * sin(2. * angle + uSeed) + .14 * sin(5. * angle + uSeed * 2.3) + .5 * sin(r * 3. + uSeed) * r;
        float sector = TAU / THREADS;
        float place = bent / sector + .5;
        float id = mod(floor(place), THREADS);
        float local = fract(place) - .5;
        float pixel = 1. / max(vRadiusPx, 1.);

        float draw = hash12(vec2(id, uSeed));
        float reach = .22 + .78 * draw * draw;
        float width = max(.009, pixel * .8);
        float tail = 1. - smoothstep(reach - .18, reach, r);
        float threads = exp(-sq(abs(local) * sector * r / width)) * tail * (1. - r * .45);
        // Fios curtos entre os longos.
        float between = exp(-sq((.5 - abs(local)) * sector * r / width)) * (1. - smoothstep(.3, .45, r)) * .6;

        // Fios cruzados: cordas retas entre dois fios vizinhos, e algumas faltam.
        float rings = 0.;
        float chord = cos(sector * .5) / cos(local * sector);
        for (int j = 0; j < 3; j++) {
            float fj = float(j);
            float base = .2 + .21 * fj + .05 * hash12(vec2(id, fj + uSeed));
            float at = base * chord * (1. - .07 * (1. - 4. * local * local));
            float exists = step(.55, hash12(vec2(id * 3. + fj, uSeed + 5.))) * step(r, reach);
            rings += exp(-sq((r - at) / max(.01, pixel * .8))) * exists * .55;
        }

        float glow = exp(-r * r * 150.) * .9 + exp(-r * 11.) * .08;
        // De longe só cabem os fios longos: os curtos e os cruzados virariam um borrão branco.
        float close = smoothstep(18., 60., vRadiusPx);
        float line = clamp(threads * mix(.6, 1., close) + (between + rings) * close, 0., 1.);
        float fade = 1. - smoothstep(.8, 1., r);
        vec3 blue = mix(vec3(.3, .52, 1.), vec3(.62, .8, 1.), uTension);
        vec3 hot = mix(blue, vec3(1.), .6);
        vec3 rgb = (hot * line * 1.5 + blue * glow * .4 + hot * exp(-r * r * 160.) * .6) * fade;
        float alpha = clamp(line * .85 + glow * .3, 0., 1.) * fade;
        gl_FragColor = vec4(rgb, alpha);
        ${NIGHT_OUTPUT}
    }
`

interface Slot {
    readonly ribbon: Mesh
    readonly burst: Mesh
    readonly from: { value: Vector3 }
    readonly to: { value: Vector3 }
    readonly launch: { value: number }
    readonly tension: { value: number }
    readonly pop: { value: number }
    readonly anchor: Vector3
    attached: boolean
    launchedAt: number
    updatedAt: number
}

/**
 * Teias do visual Detalhado: uma fita por lado, desenhada como trança de fios luminosos, e uma
 * explosão de fios na âncora. A geometria é fixa; tudo o que muda vai por uniforms.
 * `now` (ms) só alimenta o lançamento e a suavização da tensão; o brilho usa `uTime`, que fica
 * parado com movimento reduzido sem deixar a teia pela metade.
 */
export function createWebs(uniforms: NightUniforms, now: () => number = () => performance.now()): NightWebs {
    const ribbonShape = ribbonGeometry()
    const burstShape = new PlaneGeometry(1, 1)
    const viewport = { value: new Vector2(1280, 720) }
    const buffer = new Vector2()
    const next = new Vector3()
    const group = new Group()
    const materials: ShaderMaterial[] = []

    const material = (vertexShader: string, fragmentShader: string, extra: Record<string, { value: unknown }>) => {
        const shader = new ShaderMaterial({
            uniforms: { ...uniforms, uViewport: viewport, ...extra },
            vertexShader,
            fragmentShader,
            transparent: true,
            // A fita é expandida na tela: o sentido dos triângulos muda com a direção da corda.
            side: DoubleSide,
            depthWrite: false,
            depthTest: true,
            fog: false,
            blending: NormalBlending,
            premultipliedAlpha: true,
        })
        materials.push(shader)
        return shader
    }
    // O tamanho real do quadro só se conhece no desenho: a largura mínima é em pixels.
    const measured = (mesh: Mesh) => {
        mesh.onBeforeRender = (renderer) => {
            renderer.getDrawingBufferSize(buffer)
            viewport.value.copy(buffer)
        }
        mesh.frustumCulled = false
        mesh.visible = false
        return mesh
    }

    const slots: Slot[] = Array.from({ length: SLOTS }, (_, index) => {
        const seed = 1.7 + index * 2.9
        const from = { value: new Vector3() }
        const to = { value: new Vector3() }
        const launch = { value: 1 }
        const tension = { value: 0 }
        const pop = { value: 0 }
        const ribbon = measured(
            new Mesh(
                ribbonShape,
                material(RIBBON_VERTEX, RIBBON_FRAGMENT, {
                    uFrom: from,
                    uTo: to,
                    uLaunch: launch,
                    uTension: tension,
                    uSeed: { value: seed },
                }),
            ),
        )
        const burst = measured(
            new Mesh(
                burstShape,
                material(BURST_VERTEX, BURST_FRAGMENT, {
                    uAnchor: to,
                    uPop: pop,
                    uTension: tension,
                    uSeed: { value: seed + 0.9 },
                }),
            ),
        )
        // Depois do céu e do horizonte, sobre os prédios: a teia é o que há de mais próximo.
        ribbon.renderOrder = 30
        burst.renderOrder = 31
        group.add(ribbon, burst)
        return {
            ribbon,
            burst,
            from,
            to,
            launch,
            tension,
            pop,
            anchor: new Vector3(),
            attached: false,
            launchedAt: 0,
            updatedAt: 0,
        }
    })

    return {
        object: group,
        show(index, web, from) {
            const slot = slots[index]
            if (!slot) return
            if (!web) {
                // Solta de uma vez: nada de teia fantasma depois que o punho abre.
                slot.attached = false
                slot.ribbon.visible = false
                slot.burst.visible = false
                return
            }
            const time = now()
            next.set(web.anchor.x, web.anchor.y, web.anchor.z)
            if (!slot.attached || slot.anchor.distanceToSquared(next) > ANCHOR_MOVED ** 2) {
                slot.launchedAt = time
                slot.updatedAt = time
                slot.tension.value = web.pulling ? 1 : 0
            }
            slot.attached = true
            slot.anchor.copy(next)

            const step = Math.min(1, Math.max(0, time - slot.updatedAt) / TENSION_MS)
            slot.tension.value += ((web.pulling ? 1 : 0) - slot.tension.value) * step
            slot.updatedAt = time

            const flight = Math.min(1, Math.max(0, (time - slot.launchedAt) / LAUNCH_MS))
            slot.from.value.copy(from)
            slot.to.value.copy(next)
            // Sai rápido do pulso e freia ao encontrar a parede.
            slot.launch.value = 1 - (1 - flight) ** 2
            slot.ribbon.visible = true

            // Sem prédio (teia presa no céu) não há onde explodir.
            const age = Math.min(1, Math.max(0, (time - slot.launchedAt - LAUNCH_MS) / POP_MS))
            slot.pop.value = flight < 1 || web.virtual ? 0 : 1 - (1 - age) ** 3 + 0.1 * Math.sin(age * Math.PI)
            slot.burst.visible = slot.pop.value > 0
        },
        dispose() {
            ribbonShape.dispose()
            burstShape.dispose()
            for (const shader of materials) shader.dispose()
        },
    }
}
