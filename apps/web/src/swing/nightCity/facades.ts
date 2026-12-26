import { type City } from '@guess-my-move/swing'
import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial } from 'three'

import {
    NIGHT_GLSL,
    NIGHT_OUTPUT,
    type NightLayer,
    type NightUniforms,
    SUNSET,
    glslColor,
} from './atmosphere.js'
import { BAY_WINDOWS, FACADE, LOBBY_HEIGHT, PART, buildFacades } from './facadeGeometry.js'

/** Luz que chega a uma superfície fosca: céu azul, poente e o calor da rua. */
export const NIGHT_LIGHT_GLSL = /* glsl */ `
vec3 nightLight(vec3 normal, float y) {
    float sun = max(dot(normal.xz, normalize(vec2(${SUNSET.x}, ${SUNSET.z}))), 0.);
    vec3 light = ${glslColor('#566c9c')} * (.5 + .4 * normal.y);
    light += ${glslColor('#e08a96')} * sun * .22;
    return light + ${glslColor('#ffb066')} * exp(-max(y, 0.) / 8.) * .42 * (1. - abs(normal.y));
}
`

/**
 * Fachadas calculadas no fragment shader: nada de textura esticada, e a janela continua nítida
 * com o jogador agarrado à parede. De longe, cada detalhe vira a própria média e não cintila.
 */
function facadeMaterial(uniforms: NightUniforms): ShaderMaterial {
    return new ShaderMaterial({
        uniforms: { ...uniforms },
        vertexShader: /* glsl */ `
            attribute vec2 aGrid;
            attribute vec4 aSize;
            attribute vec4 aInfo;
            varying vec2 vGrid;
            varying vec3 vWorld;
            flat varying vec3 vNormal;
            flat varying vec4 vSize;
            flat varying vec4 vInfo;
            void main() {
                vGrid = aGrid;
                vWorld = position;
                vNormal = normal;
                vSize = aSize;
                vInfo = aInfo;
                gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
            }
        `,
        fragmentShader: /* glsl */ `
            ${NIGHT_GLSL}
            ${NIGHT_LIGHT_GLSL}
            varying vec2 vGrid;
            varying vec3 vWorld;
            flat varying vec3 vNormal;
            flat varying vec4 vSize;
            flat varying vec4 vInfo;

            const vec3 AMBER = ${glslColor('#ffb055')};

            vec3 wallColor(float seed, float family) {
                float pick = fract(seed * 31.7);
                if (family == ${FACADE.glass}.) return mix(${glslColor('#3a4152')}, ${glslColor('#6b6a70')}, pick);
                if (family == ${FACADE.frame}.) return mix(${glslColor('#8b8b8b')}, ${glslColor('#aba395')}, pick);
                return mix(${glslColor('#83888c')}, ${glslColor('#aca48f')}, pick);
            }

            /** Sala atrás do vidro: um raio numa caixa dá teto, fundo e móveis com paralaxe real. */
            vec3 room(vec2 p, vec2 box, vec3 ray, float id, float office) {
                float depth = office > .5 ? 7. : 4.;
                vec3 inv = 1. / (abs(ray) + 1e-4);
                float tx = (ray.x > 0. ? box.x - p.x : p.x) * inv.x;
                float ty = (ray.y > 0. ? box.y - p.y : p.y) * inv.y;
                float tz = depth * inv.z;
                float t = min(tx, min(ty, tz));
                vec3 hit = vec3(p, 0.) + ray * t;
                float warmth = hash12(vec2(id, 7.3));
                vec3 tone = mix(${glslColor('#ffa84a')}, ${glslColor('#ffd9a0')}, warmth * warmth);
                vec3 color;
                if (t == ty && ray.y > 0.) {
                    float strip = band(fract(hit.x / 2.6), .28, .72, .06) * band(fract(hit.z / 2.3), .38, .6, .08);
                    color = tone * (.42 + strip * 2.6);
                } else if (t == ty) {
                    color = tone * vec3(.16, .11, .09);
                } else if (t == tz) {
                    float shelf = hash12(vec2(floor(hit.x / 1.3), id));
                    color = tone * (.3 + .3 * hit.y / box.y);
                    color *= mix(1., .45, step(hit.y, .6 + shelf * 1.7) * step(.35, shelf));
                } else {
                    color = tone * .3;
                }
                // Mesas, plantas e gente perto do vidro aparecem em silhueta.
                vec2 near = p + ray.xy * inv.z * 1.1;
                float pitch = office > .5 ? 1.7 : 1.1;
                float slot = floor(near.x / pitch);
                float tall = hash12(vec2(slot, id + 3.1));
                float across = abs(fract(near.x / pitch) - .5);
                float top = office > .5 ? .74 + .42 * step(across, .13) * step(.45, tall) : 1.4 * tall * tall;
                if (tall > .9) top = 1.55 - across * across * 5.;
                color *= mix(1., .3, step(near.y, top) * step(.2, tall) * step(across, .44));
                return color * (1. - .06 * min(t, 9.));
            }

            void main() {
                float seed = vInfo.x, family = vInfo.y, roof = vInfo.z;
                vec3 ray = vWorld - cameraPosition;
                float far = length(ray);
                ray /= far;
                vec2 w = fwidth(vGrid) + 1e-4;
                vec2 meters = vec2(vGrid.x * vSize.x, vWorld.y);
                vec4 stain = texture2D(uNoise, meters / 11. + seed);
                float grain = texture2D(uNoise, meters / 1.9).b;
                float streak = texture2D(uNoise, vec2(meters.x / 7., meters.y / 90.) + seed).a;
                vec3 light = nightLight(vNormal, vWorld.y);
                vec3 albedo = wallColor(seed, family) * (.66 + .34 * stain.g + .16 * (grain - .5));
                albedo *= .82 + .3 * streak;

                if (vInfo.w > ${PART.rim}.5) {
                    // Concreto aparente em relevo: marcas de forma, base manchada e focos quentes no pé.
                    if (family == ${FACADE.glass}.) albedo = ${glslColor('#9c9a98')} * (.55 + .5 * stain.g) * (.8 + .3 * streak);
                    float plank = abs(fract(vWorld.y / 1.35) - .5) * 1.35;
                    float joints = 1. - smoothstep(.01, .01 + w.y, plank);
                    albedo *= 1. - .22 * joints * (1. - smoothstep(.1, .4, w.y));
                    vec3 color = albedo * light * (vNormal.y < -.5 ? .35 : 1.);
                    float stage = family == ${FACADE.frame}. ? vSize.y * 2. : 400.;
                    float rise = vWorld.y - ${LOBBY_HEIGHT}.;
                    float level = max(floor(rise / stage), -1.);
                    float climb = level < 0. ? vWorld.y : rise - level * stage;
                    float lamp = step(hash12(vec2(floor(vGrid.x / (vSize.x * ${BAY_WINDOWS}.) + .5) + seed * 61., level)), level < 0. ? .8 : .62);
                    if (vInfo.w < ${PART.beam}.) color += albedo * AMBER * lamp * (2.4 * exp(-climb / 1.5) + .8 * exp(-climb / 5.));
                    // A luz das salas escapa pela lateral das colunas e por baixo das vigas.
                    else color += albedo * AMBER * max(-vNormal.y, 0.) * .55;
                    gl_FragColor = vec4(nightHaze(color, vWorld), 1.);
                    ${NIGHT_OUTPUT}
                    return;
                }
                if (vInfo.w > .5) {
                    gl_FragColor = vec4(nightHaze(albedo * light * (.8 + .5 * vNormal.y), vWorld), 1.);
                    ${NIGHT_OUTPUT}
                    return;
                }

                bool shop = vGrid.y < 0.;
                vec2 cell = floor(vGrid);
                vec2 f = fract(vGrid);
                vec2 size = vSize.xy;
                float office = family < 1.5 ? 1. : 0.;
                vec4 open;
                float recess = .3;
                if (family == ${FACADE.glass}.) { open = vec4(.035, .965, .05, .97); recess = .06; }
                else if (family == ${FACADE.ribbon}.) open = vec4(.03, .97, .3, .9);
                else if (family == ${FACADE.homes}.) open = vec4(.07, .93, .3, .86);
                else { open = vec4(.02, .98, .03, .93); recess = .35; }

                // O térreo vira vitrine larga, no mesmo vão das colunas.
                float bay = ${BAY_WINDOWS}.;
                if (shop) {
                    size = vec2(vSize.x * bay, ${LOBBY_HEIGHT}.);
                    f = vec2(fract(vGrid.x / bay), vWorld.y / size.y);
                    cell = vec2(floor(vGrid.x / bay), -1.);
                    w = vec2(w.x / bay, w.y * vSize.y / size.y);
                    open = vec4(.06, .94, .05, .66);
                    recess = .4;
                    office = 1.;
                }
                float blank = step(vSize.w, vGrid.y) + step(vSize.z, .5);
                // Moradias: uma empena de concreto entre cada prumada de janelas.
                float strip = 1.;
                if (family == ${FACADE.homes}. && !shop) {
                    float turn = fract(vGrid.x / bay) * bay;
                    strip = mix(band(turn, 1., bay, w.x), .75, smoothstep(1., 3., w.x));
                    blank += 1. - strip;
                }
                vec2 cover = vec2(
                    mix(band(f.x, open.x, open.y, w.x), open.y - open.x, smoothstep(.35, .9, w.x)),
                    mix(band(f.y, open.z, open.w, w.y), open.w - open.z, smoothstep(.35, .9, w.y))
                );
                float window = cover.x * cover.y * (1. - min(blank, 1.));

                // Quem está aceso: andares inteiros nos escritórios, janelas soltas nas moradias.
                float zone = floor(cell.x / bay);
                float home = hash12(cell + seed * 311.);
                float floorPick = hash12(vec2(cell.y, seed * 733.));
                float zonePick = hash12(vec2(zone + seed * 97., cell.y));
                float busy = (family == ${FACADE.frame}. ? .42 : .13) + .24 * fract(seed * 13.);
                float lit, average;
                if (shop) {
                    average = .62;
                    lit = step(home, average);
                } else if (office > .5) {
                    bool crown = cell.y > vSize.w - 1.5 && fract(seed * 57.) < .55;
                    lit = crown ? 1. : step(floorPick, busy) * step(zonePick, .85) + step(zonePick, .1);
                    lit = min(lit, 1.) * step(.07, home);
                    average = busy * .85 + .1;
                } else {
                    // A sala acende duas ou três janelas juntas; os quartos, uma só.
                    average = .2 + .1 * fract(seed * 13.);
                    lit = max(step(zonePick, average * .6), step(home, average * .5));
                }
                float span = shop ? 1. : office > .5 ? bay : 1.;
                float blur = smoothstep(.6, 1.8, max(w.x / span, w.y));
                lit = mix(lit, average, blur);

                vec3 tangent = vec3(vNormal.z, 0., -vNormal.x);
                vec3 inside = vec3(dot(ray, tangent), ray.y, max(-dot(ray, vNormal), .02));
                float facing = clamp(-dot(ray, vNormal), 0., 1.);

                // Vidro: o céu e a cidade refletidos, mais fortes de raspão.
                float tilt = hash12(cell + 5.) - .5;
                vec3 bounce = reflect(ray, vNormal);
                float cloud = .35 + 1.1 * smoothstep(.3, .7, texture2D(uNoise, bounce.xz / (abs(bounce.y) + .3) * .16 + tilt * .02).r);
                // Até certa altura, o que o vidro reflete são os prédios do outro lado, não o céu.
                vec3 mirrored = mix(vec3(.018, .024, .05), skyTone(bounce) * cloud, smoothstep(-.12, .3, bounce.y));
                float fresnel = (family == ${FACADE.glass}. ? .3 : .12) + .7 * pow(1. - facing, 3.5);
                vec3 glass = ${glslColor('#0a1224')} * (.8 + .7 * tilt) + mirrored * fresnel * (1. + tilt * .5);

                float detail = 1. - smoothstep(.1, .3, w.x);
                // Cada sala tem brilho e tom próprios; as mais fortes puxam para o branco quente.
                float power = hash12(vec2(zone, cell.y) + seed);
                vec3 glow = mix(AMBER, ${glslColor('#ffdca8')}, power * power * .8) * mix(.3, 1.25, power);
                float reveal = 0.;
                if (detail > 0. && window > 0.) {
                    vec2 shift = inside.xy / inside.z * recess / size;
                    vec2 deep = f + clamp(shift, -.6, .6);
                    reveal = (1. - step(open.x, deep.x) * step(deep.x, open.y)
                        * step(open.z, deep.y) * step(deep.y, open.w)) * detail;
                    if (lit > .02) {
                        float roomId = shop || office < .5 ? cell.x : zone;
                        vec2 box = vec2(size.x * span, size.y);
                        vec2 p = vec2((f.x + (span > 1. ? cell.x - zone * bay : 0.)) * size.x, f.y * size.y);
                        vec3 view = room(p, box, inside, roomId + cell.y * 13. + seed * 57., office);
                        // Persianas e cortinas fechadas em parte das janelas.
                        float blind = hash12(cell + seed * 41. + 9.);
                        if (!shop && blind > .74 && f.y > mix(open.z, open.w, fract(blind * 17.)))
                            view = AMBER * (.3 + .1 * step(.5, fract(f.y * size.y * 7.)));
                        glow = mix(glow, view * mix(1.4, 2.7, power), detail);
                    }
                    // Caixilhos finos entre os vidros.
                    float bars = family == ${FACADE.homes}. ? .5 : 2.;
                    float bar = 1. - smoothstep(.018, .018 + w.x, abs(f.x - bars));
                    if (family == ${FACADE.frame}. && !shop) bar = max(bar, 1. - smoothstep(.012, .012 + w.y, abs(f.y - .68)));
                    glow *= 1. - bar * .8 * detail;
                    glass *= 1. - bar * .6 * detail;
                }
                vec3 pane = mix(glass, glow * (1. - fresnel * .6) + glass * .35, lit);
                // A sombra do vão escurece o alto da janela.
                pane *= 1. - .35 * smoothstep(open.w - .16, open.w, f.y) * (recess > .1 ? 1. : 0.) * (1. - blur);

                // Parede: juntas, peitoris e luz que escapa das janelas.
                vec3 wall = albedo * light;
                if (family == ${FACADE.glass}. && !shop) {
                    // Entre os vidros, só o caixilho metálico, que também espelha o céu.
                    wall = mix(wall * .5, mirrored * fresnel, .4 * (1. - min(blank, 1.)));
                } else if (family == ${FACADE.frame}. && !shop) {
                    wall = mix(wall * .22, wall, min(blank, 1.));
                } else if (family == ${FACADE.homes}. && !shop) {
                    // Peitoris escuros em metade dos prédios: as prumadas viram riscos verticais.
                    wall *= 1. - (fract(seed * 29.) < .6 ? .62 : .18) * strip * step(vGrid.y, vSize.w);
                }
                float joint = 1. - smoothstep(.012, .012 + w.y, min(f.y, 1. - f.y));
                wall *= 1. - .28 * joint * (1. - smoothstep(.1, .4, w.y));
                float sill = band(f.y, open.z - .055, open.z - .01, w.y) * band(f.x, open.x - .05, open.y + .05, w.x);
                if (office < .5) wall *= 1. + .45 * sill * (1. - min(blank, 1.));
                vec2 beside = max(max(open.xz - f, f - open.yw), 0.) * size;
                wall += AMBER * lit * .13 * exp(-length(beside) * 4.5) * (1. - min(blank, 1.));
                wall = mix(wall, wall * .55 + AMBER * lit * .12, reveal);
                pane = mix(pane, wall, reveal);

                if (shop) {
                    // Letreiro contínuo sobre as vitrines, de cor própria em cada loja.
                    float sign = band(f.y, .7, .86, w.y) * band(f.x, .04, .96, w.x) * step(home, .5);
                    float hue = hash12(cell + seed * 19.);
                    vec3 neon = hue < .5 ? ${glslColor('#ffce8a')} : hue < .72 ? ${glslColor('#e4483c')}
                        : hue < .88 ? ${glslColor('#4d8df0')} : ${glslColor('#58c98c')};
                    wall += neon * sign * (.16 + .6 * step(.42, hash12(vec2(floor(f.x * 34.), hue * 90.))) * band(f.y, .735, .825, w.y));
                } else {
                    // Focos quentes no pé das fachadas, um por vão.
                    float beam = abs(fract(vGrid.x / bay) - .5) * bay * vSize.x;
                    float climb = max(vWorld.y - ${LOBBY_HEIGHT}. , 0.);
                    wall += albedo * AMBER * exp(-climb / 6.) * exp(-beam * beam / (1.5 + climb * .5)) * 1.1
                        * step(.4, fract(seed * 23.));
                }

                vec3 color = mix(wall, pane, window);

                // Plantas pendentes na mureta de alguns prédios baixos.
                if (roof < 45. && fract(seed * 71.) < .42) {
                    float drop = roof + .75 - vWorld.y;
                    float hang = texture2D(uNoise, vec2(meters.x / 23., seed)).g * 5.4 - 1.5;
                    float leaf = texture2D(uNoise, meters / 5.3).b * .6 + texture2D(uNoise, meters.yx / 1.7).g * .4;
                    float leaves = step(drop, hang - leaf * 1.3) * step(-.8, drop);
                    color = mix(color, ${glslColor('#3f6b35')} * (.25 + 1.1 * leaf * leaf) * (light + .12), leaves);
                }
                gl_FragColor = vec4(nightHaze(color, vWorld), 1.);
                ${NIGHT_OUTPUT}
            }
        `,
    })
}

export function createFacades(city: City, uniforms: NightUniforms): NightLayer {
    const data = buildFacades(city)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(data.positions, 3))
    geometry.setAttribute('normal', new BufferAttribute(data.normals, 3))
    geometry.setAttribute('aGrid', new BufferAttribute(data.grid, 2))
    geometry.setAttribute('aSize', new BufferAttribute(data.size, 4))
    geometry.setAttribute('aInfo', new BufferAttribute(data.info, 4))
    geometry.setIndex(new BufferAttribute(data.indices, 1))
    const material = facadeMaterial(uniforms)
    return {
        object: new Mesh(geometry, material),
        dispose() {
            geometry.dispose()
            material.dispose()
        },
    }
}
