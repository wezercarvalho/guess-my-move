import { CylinderGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three'

import { NIGHT_GLSL, NIGHT_OUTPUT, type NightLayer, type NightUniforms } from './atmosphere.js'

/** Raio do horizonte, em metros: além da cidade jogável e dentro do domo do céu (1900). */
export const SKYLINE_RADIUS = 1700
const TOP = 620
const BOTTOM = -1300

/**
 * Azimutes dos marcos, em radianos medidos como na geometria do cilindro (x = sen, z = cos):
 * π é a direção -Z, o fim das avenidas. Valores maiores que π ficam à esquerda de quem olha para -Z.
 */
export const SKYLINE_LANDMARKS = {
    /** Torre de TV de treliça, um pouco à esquerda do poente. */
    tvTower: Math.PI + 0.16,
    /** Ponte estaiada com mastro em X, à direita (cerca de 40° de -Z). */
    bridge: Math.PI - 0.7,
    /** Outra torre, do lado oposto: agulha com mirante. */
    spire: 0.78,
} as const

const metres = (angle: number) => (angle * SKYLINE_RADIUS).toFixed(2)

const FRAGMENT = /* glsl */ `
    ${NIGHT_GLSL}
    varying vec3 vWorld;
    varying float vU;

    const float R = ${SKYLINE_RADIUS.toFixed(1)};
    const float TAU = 6.2831853;
    const float CIRC = TAU * R;
    const float XT = ${metres(SKYLINE_LANDMARKS.tvTower)};
    const float XB = ${metres(SKYLINE_LANDMARKS.bridge)};
    const float XS = ${metres(SKYLINE_LANDMARKS.spire)};

    float sq(float v) { return v * v; }
    float h1(float n, float seed) { return hash12(vec2(n, seed)); }

    // Ruído de valor periódico: fecha a volta sem emenda atrás do jogador.
    float vnoise(float t, float period, float seed) {
        float i = floor(t);
        float f = t - i;
        f = f * f * (3. - 2. * f);
        return mix(h1(mod(i, period), seed), h1(mod(i + 1., period), seed), f);
    }

    // Cobertura de uma linha de meia-largura w a distância d, para um pixel de tamanho pix.
    float lineCover(float d, float w, float pix) {
        return clamp((w - d) / pix + .5, 0., 1.);
    }

    float segDist(vec2 p, vec2 a, vec2 b) {
        vec2 ab = b - a;
        float t = clamp(dot(p - a, ab) / dot(ab, ab), 0., 1.);
        return length(p - a - ab * t);
    }

    // O rio: perto da ponte os prédios baixam para deixar o vão aberto.
    float opening(float x) {
        return mix(.1, 1., smoothstep(430., 800., abs(x - XB)));
    }

    float edgeAt(float k, float count, float cell, float seed) {
        return (k + .7 * (h1(mod(k, count), seed) - .5)) * cell;
    }

    float towerOf(float id, float seed) {
        return step(.968, h1(id, seed + 11.));
    }

    // Altura do prédio b: bairros altos e baixos (16 prédios por bairro) e uns poucos espigões.
    float heightAt(float b, float count, float lo, float hi, float seed) {
        float id = mod(b, count);
        float env = smoothstep(.28, .8, vnoise(id / 16., count / 16., seed + 3.));
        float r = h1(id, seed + 7.);
        float h = lo + (hi - lo) * (.08 + .92 * env * env) * (.3 + .7 * r);
        h = mix(h, hi * (1.3 + .5 * h1(id, seed + 13.)), towerOf(id, seed));
        return mix(lo * .4, h, opening((b + .5) * CIRC / count));
    }

    // Uma camada de prédios: devolve a cor do corpo e a cobertura. "emit" são as janelas e as
    // luzes de aviso, que somam à cor sem depender da cobertura.
    vec4 layer(float x, float y, float dx, float dy, float count, float lo, float hi,
               float seed, float haze, float lit, vec3 hz, out vec3 emit) {
        emit = vec3(0.);
        float cell = CIRC / count;
        if (y > hi * 1.9 + 60.) return vec4(0.);
        float k0 = floor(x / cell);
        float e0 = edgeAt(k0, count, cell, seed);
        float e1 = edgeAt(k0 + 1., count, cell, seed);
        float b = x < e0 ? k0 - 1. : (x < e1 ? k0 : k0 + 1.);
        float eL = b < k0 ? edgeAt(k0 - 1., count, cell, seed) : (b == k0 ? e0 : e1);
        float eR = b < k0 ? e0 : (b == k0 ? e1 : edgeAt(k0 + 2., count, cell, seed));
        float hb = heightAt(b, count, lo, hi, seed);
        float id = mod(b, count);
        float tall = towerOf(id, seed);
        float spike = tall * (22. + 16. * h1(id, seed + 17.));
        float xc = (eL + eR) * .5;

        float cover = clamp((hb - y) / dy + .5, 0., 1.);
        // Nas bordas laterais, mistura com a altura do vizinho para não serrilhar ao girar.
        float fl = clamp((x - eL) / dx + .5, 0., 1.);
        if (fl < 1.) cover = mix(clamp((heightAt(b - 1., count, lo, hi, seed) - y) / dy + .5, 0., 1.), cover, fl);
        float fr = clamp((eR - x) / dx + .5, 0., 1.);
        if (fr < 1.) cover = mix(clamp((heightAt(b + 1., count, lo, hi, seed) - y) / dy + .5, 0., 1.), cover, fr);
        cover = max(cover, tall * band(abs(x - xc), 0., 1., dx) * band(y, hb - 2., hb + spike, dy));

        // Janelas: andares inteiros acesos e, dentro deles, janelas soltas. Longe viram média.
        float wx = 10., wy = 6.5;
        vec2 cellp = vec2((x - eL) / wx, y / wy);
        vec2 win = floor(cellp);
        float floorOn = step(.4, h1(win.y + id * 91., seed + 21.));
        float winOn = step(.3, h1(win.x * 17. + win.y * 3. + id * 131., seed + 23.));
        float sharp = band(fract(cellp.x), .2, .8, dx / wx) * band(fract(cellp.y), .25, .72, dy / wy);
        float fade = smoothstep(.35, .9, max(dx / wx, dy / wy));
        float windows = mix(floorOn * winOn * sharp, .6 * .7 * .12, fade);
        windows *= band(x, eL + 3., eR - 3., dx) * band(y, 6., hb - 3., dy) * lit;
        float cool = step(.86, h1(id, seed + 31.));
        vec3 tint = mix(vec3(1., .66, .3), vec3(.62, .8, 1.), cool) * (.85 + .3 * h1(win.x + win.y * 7., seed + 5.));
        emit = tint * windows * 2. * (1. - haze * .35);

        // Luz de aviso vermelha no alto dos espigões, piscando devagar.
        if (tall > 0.) {
            float blink = .55 + .45 * sin(uTime * 2.4 + id * 5.1);
            float glow = exp(-(sq(x - xc) + sq(y - hb - spike)) / 14.);
            emit += vec3(1., .12, .08) * glow * blink * 2.2;
        }

        vec3 body = mix(vec3(.004, .007, .03), hz * .3, haze);
        // O pé dos prédios se dissolve na névoa; o mesmo tom pinta o chão abaixo de y = 0.
        body = mix(body, hz, exp(-y / 45.) * .8);
        return vec4(body, cover);
    }

    void composite(inout vec3 rgb, inout float a, vec4 body, vec3 emit) {
        rgb = rgb * (1. - body.a) + body.rgb * body.a + emit;
        a = a * (1. - body.a) + body.a;
    }

    // Torre de TV de treliça: fuste afunilado, plataformas, mastro fino e luzes vermelhas.
    void tvTower(float x, float y, float dx, float dy, vec3 hz, inout vec3 rgb, inout float a) {
        float xr = abs(x - XT);
        if (xr > 40. || y > 300.) return;
        float shaft = mix(12.5, 3.4, pow(smoothstep(0., 150., y), .7));
        float platform = band(y, 128., 146., dy) * 8.5 + band(y, 150., 158., dy) * 4.;
        float mast = mix(1.3, .45, smoothstep(158., 268., y));
        float hw = y < 150. ? max(shaft, platform) : max(mast, platform);
        float cover = band(xr, 0., hw, dx) * band(y, 0., 268., dy);
        // A treliça reflete o poente: laranja nos nós, ferrugem entre eles.
        float nodes = band(fract(y / 17.), 0., .2, dy / 17.);
        vec3 metal = mix(vec3(.2, .038, .03), vec3(1., .32, .1), .28 + .6 * nodes);
        metal = mix(metal, hz, .22);
        rgb = mix(rgb, metal, cover);
        a = a * (1. - cover) + cover;
        float blink = .6 + .4 * sin(uTime * 2.1);
        rgb += vec3(1., .1, .06) * exp(-(sq(x - XT) + sq(y - 270.)) / 22.) * blink * 2.6;
        rgb += vec3(1., .5, .2) * exp(-(sq(xr) + sq(y - 137.)) / 60.) * .9;
    }

    // Agulha com mirante e luzes brancas, do outro lado da cidade.
    void needleTower(float x, float y, float dx, float dy, vec3 hz, inout vec3 rgb, inout float a) {
        float xr = abs(x - XS);
        if (xr > 40. || y > 300.) return;
        float shaft = mix(4.2, 2., smoothstep(0., 175., y));
        float pod = band(y, 160., 168., dy) * 16. + band(y, 168., 184., dy) * 12.;
        float needle = mix(1.2, .4, smoothstep(190., 250., y));
        float hw = y < 188. ? max(shaft, pod) : needle;
        float cover = band(xr, 0., hw, dx) * band(y, 0., 250., dy);
        vec3 metal = mix(vec3(.02, .03, .09), hz, .5);
        rgb = mix(rgb, metal, cover);
        a = a * (1. - cover) + cover;
        float rooms = band(y, 163., 182., dy) * band(xr, 0., 14., dx) * step(.35, h1(floor((x - XS) / 4.), 3.));
        rgb += vec3(1., .75, .42) * rooms * 1.1;
        rgb += vec3(.7, .85, 1.) * band(y, 100., 108., dy) * band(xr, 0., 3.4, dx) * .7;
        float blink = .6 + .4 * sin(uTime * 1.7 + 2.);
        rgb += vec3(1., .12, .08) * exp(-(sq(x - XS) + sq(y - 251.)) / 20.) * blink * 2.4;
    }

    // Ponte estaiada: tabuleiro com luzes, mastro em X aceso e leque de cabos finos.
    void bridge(float x, float y, float dx, float dy, vec3 hz, inout vec3 rgb, inout float a) {
        float xr = x - XB;
        if (abs(xr) > 560. || y > 200.) return;
        float pix = max(dx, dy);
        float deckY = 34.;
        vec2 p = vec2(abs(xr), y);
        float deck = band(y, deckY - 1.8, deckY + 1.8, dy) * band(abs(xr), 0., 520., dx);
        vec3 gold = mix(vec3(1., .58, .16), hz, .06);
        rgb = mix(rgb, mix(vec3(.02, .025, .07), hz, .4), deck);
        a = a * (1. - deck) + deck;
        float dots = step(.25, h1(floor(xr / 7.), 41.));
        rgb += gold * band(y, deckY + 1., deckY + 2.6, dy) * band(abs(xr), 0., 520., dx) * mix(.55, dots, smoothstep(.6, 1.6, 7. / dx)) * .6;
        // Mastro em X: duas pernas que se cruzam a dois terços da altura.
        float height = 176.;
        vec2 legA = vec2(20., deckY);
        vec2 legB = vec2(-12., height);
        float legs = min(segDist(vec2(xr, y), legA, legB), segDist(vec2(xr, y), vec2(-legA.x, deckY), vec2(-legB.x, height)));
        float mast = lineCover(legs, 2.1, pix);
        rgb = mix(rgb, gold * .85, mast);
        a = a * (1. - mast) + mast;
        rgb += gold * exp(-legs / 14.) * .07 * step(y, height + 6.);
        // Cabos: do mastro para o tabuleiro, abertos em leque dos dois lados.
        float cables = 0.;
        for (int i = 0; i < 10; i++) {
            float fi = float(i);
            vec2 top = vec2(0., 100. + fi * 7.4);
            vec2 foot = vec2(46. + fi * 43., deckY + 1.);
            cables = max(cables, lineCover(segDist(p, top, foot), .5, pix) * (.75 - fi * .03));
        }
        rgb = mix(rgb, gold * .65, cables * .85);
        a = a * (1. - cables * .5) + cables * .5;
    }

    void main() {
        vec3 ray = vWorld - cameraPosition;
        vec3 dir = ray / max(length(ray), 1e-3);
        vec3 hz = hazeTone(dir);
        float x = vU * CIRC;
        float y = vWorld.y;
        float dx = max(fwidth(x), .5);
        float dy = max(fwidth(y), .5);

        // Chão de névoa: nunca fica vão entre o chão, a névoa e os prédios, em nenhuma altura.
        float ground = clamp((5. - y) / dy + .5, 0., 1.);
        vec3 rgb = hz * ground;
        float a = ground;
        vec3 emit;
        vec4 farLayer = layer(x, y, dx, dy, 512., 16., 110., 1.3, .8, .55, hz, emit);
        composite(rgb, a, farLayer, emit);
        bridge(x, y, dx, dy, hz, rgb, a);
        vec4 midLayer = layer(x, y, dx, dy, 384., 18., 150., 7.9, .64, .8, hz, emit);
        composite(rgb, a, midLayer, emit);
        tvTower(x, y, dx, dy, hz, rgb, a);
        needleTower(x, y, dx, dy, hz, rgb, a);
        vec4 nearLayer = layer(x, y, dx, dy, 288., 20., 185., 19.1, .5, 1., hz, emit);
        composite(rgb, a, nearLayer, emit);
        // Brilho das luzes da cidade no ar baixo, mais forte onde o bairro é denso.
        rgb += vec3(1., .5, .22) * exp(-max(y, 0.) / 38.) * .085 * smoothstep(.2, .8, vnoise(x * 38. / CIRC, 38., 9.)) * a;
        gl_FragColor = vec4(rgb, clamp(a, 0., 1.));
        ${NIGHT_OUTPUT}
    }
`

/**
 * Horizonte distante: silhuetas em três camadas, janelas minúsculas, uma torre de TV, uma ponte
 * estaiada e uma agulha, tudo procedural num cilindro que acompanha a câmera só em x e z. Fica
 * depois do céu, sem escrever profundidade, e o pé desce abaixo do chão e se funde à névoa.
 */
export function createSkyline(uniforms: NightUniforms): NightLayer {
    const geometry = new CylinderGeometry(SKYLINE_RADIUS, SKYLINE_RADIUS, TOP - BOTTOM, 96, 1, true)
    const material = new ShaderMaterial({
        uniforms: { ...uniforms },
        side: DoubleSide,
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        depthTest: true,
        fog: false,
        vertexShader: /* glsl */ `
            varying vec3 vWorld;
            varying float vU;
            void main() {
                vU = uv.x;
                vec4 world = modelMatrix * vec4(position, 1.);
                vWorld = world.xyz;
                gl_Position = projectionMatrix * viewMatrix * world;
            }
        `,
        fragmentShader: FRAGMENT,
    })
    const object = new Mesh(geometry, material)
    // Depois do domo do céu (10) e antes das teias (30).
    object.renderOrder = 11
    object.frustumCulled = false
    object.position.y = (TOP + BOTTOM) / 2
    return {
        object,
        update: ({ camera }) => {
            object.position.x = camera.position.x
            object.position.z = camera.position.z
        },
        dispose() {
            geometry.dispose()
            material.dispose()
        },
    }
}
