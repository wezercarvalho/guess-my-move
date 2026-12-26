import { type Vec3 } from '@guess-my-move/swing'
import {
    Color,
    DataTexture,
    LinearFilter,
    LinearMipmapLinearFilter,
    type Object3D,
    type PerspectiveCamera,
    RGBAFormat,
    RepeatWrapping,
    type Texture,
} from 'three'

/** O que cada camada recebe por quadro. O tempo, em segundos, para quando há movimento reduzido. */
export interface NightFrame {
    readonly position: Vec3
    readonly camera: PerspectiveCamera
    readonly time: number
}

/** Parte independente do visual Detalhado; quem monta a cena só conhece este contrato. */
export interface NightLayer {
    readonly object: Object3D
    update?(frame: NightFrame): void
    dispose(): void
}

/** Uniforms divididos por todos os materiais: basta atualizar o tempo uma vez por quadro. */
export interface NightUniforms {
    readonly uTime: { value: number }
    readonly uNoise: { value: Texture }
}

/** Direção horizontal do poente: o fim das avenidas, que correm para -Z. */
export const SUNSET = { x: -0.28, z: -0.96 } as const

/** Cor média do horizonte, para os materiais comuns do Three.js que usam `Fog`. */
export const NIGHT_FOG = '#33406f'

/** Converte `#rrggbb` num `vec3` linear, porque os cálculos dos shaders são lineares. */
export function glslColor(hex: string): string {
    const { r, g, b } = new Color(hex)
    return `vec3(${r.toFixed(5)}, ${g.toFixed(5)}, ${b.toFixed(5)})`
}

/**
 * Céu, névoa e ruído comuns a todos os shaders. O mesmo `skyTone` pinta o céu e os
 * reflexos, e o mesmo `hazeTone` pinta a névoa e a base do céu: a cidade se dissolve sem emenda.
 */
export const NIGHT_GLSL = /* glsl */ `
uniform float uTime;
uniform sampler2D uNoise;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

/** Cobertura de uma faixa entre lo e hi, filtrada pela largura w do pixel. */
float band(float x, float lo, float hi, float w) {
    return clamp((x - lo) / w + .5, 0., 1.) * clamp((hi - x) / w + .5, 0., 1.);
}

float sunsetFacing(vec2 flatDir) {
    return max(.5 + .5 * dot(flatDir / max(length(flatDir), 1e-4), normalize(vec2(${SUNSET.x}, ${SUNSET.z}))), 0.);
}

/** Cor do céu sem nuvens na direção dir (normalizada). */
vec3 skyTone(vec3 dir) {
    float h = max(dir.y, 0.);
    float s = sunsetFacing(dir.xz);
    float s4 = s * s * s * s;
    float s16 = s4 * s4 * s4 * s4;
    vec3 color = mix(${glslColor('#1f58bd')}, ${glslColor('#0a2468')}, smoothstep(.05, .75, h));
    color = mix(${glslColor('#3f62b4')}, color, smoothstep(0., .2, h));
    color = mix(color, ${glslColor('#5c55a8')}, exp(-h * 14.) * (.04 + .5 * s4));
    color = mix(color, ${glslColor('#e0608a')}, exp(-h * 7.5) * s16 * s4 * .95);
    return mix(color, ${glslColor('#ff9450')}, exp(-h * 13.) * s16 * s16);
}

/** Cor do ar parado entre os prédios: mais escura e azul que o céu, para a cidade ter fundo. */
vec3 hazeTone(vec3 dir) {
    float s = sunsetFacing(dir.xz);
    float s8 = s * s * s * s * s * s * s * s;
    return mix(${glslColor('#23408a')}, ${glslColor('#94587c')}, s8 * s8 * s8 * .7);
}

/** Dissolve a cor no horizonte conforme a distância ao ponto world. */
vec3 nightHaze(vec3 color, vec3 world) {
    vec3 ray = world - cameraPosition;
    float far = length(ray);
    float amount = 1. - exp(-pow(far * .00088, 1.7));
    return mix(color, hazeTone(ray / max(far, 1e-3)), amount);
}

/** Acabamento de fotografia noturna: sombras fundas, luzes que não estouram e cor viva. */
vec3 nightGrade(vec3 color) {
    color *= (color + .012) / (color + .05);
    color = 1. - exp(-color * 1.75);
    float grey = dot(color, vec3(.2126, .7152, .0722));
    return max(mix(vec3(grey), color, 1.1), 0.);
}
`

/** Fim de todo fragment shader: acabamento comum e conversão do espaço linear para o da tela. */
export const NIGHT_OUTPUT = `
gl_FragColor.rgb = nightGrade(gl_FragColor.rgb);
#include <colorspace_fragment>
`

/** Sequência pseudoaleatória fixa: a cidade é sempre a mesma. */
export function randomSequence(seed: number): () => number {
    let value = seed >>> 0
    return () => {
        value = (Math.imul(value, 1664525) + 1013904223) >>> 0
        return value / 4_294_967_296
    }
}

const NOISE_SIZE = 256

/**
 * Ruído repetível em RGBA: R são nuvens (várias oitavas), G são manchas largas, B é grão fino e
 * A são estrias. Calculado uma vez, sem download.
 */
export function noiseTexture(): DataTexture {
    const layer = (cells: number, seed: number) => {
        const random = randomSequence(seed)
        const lattice = Float32Array.from({ length: cells * cells }, random)
        const at = (x: number, y: number) => lattice[(y % cells) * cells + (x % cells)] ?? 0
        const smooth = (t: number) => t * t * (3 - 2 * t)
        return (x: number, y: number) => {
            const fx = (x * cells) / NOISE_SIZE, fy = (y * cells) / NOISE_SIZE
            const ix = Math.floor(fx), iy = Math.floor(fy)
            const tx = smooth(fx - ix), ty = smooth(fy - iy)
            const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * tx
            const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * tx
            return top + (bottom - top) * ty
        }
    }
    const octaves = [4, 8, 16, 32, 64].map((cells, index) => layer(cells, 11 + index * 17))
    const wide = layer(6, 401), medium = layer(24, 402), grain = layer(128, 403), streak = layer(64, 404)
    const data = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4)
    for (let y = 0; y < NOISE_SIZE; y++) {
        for (let x = 0; x < NOISE_SIZE; x++) {
            let clouds = 0, weight = 0.5
            for (const octave of octaves) {
                clouds += octave(x, y) * weight
                weight /= 2
            }
            const offset = (y * NOISE_SIZE + x) * 4
            data[offset] = (clouds / 0.96875) * 255
            data[offset + 1] = (wide(x, y) * 0.65 + medium(x, y) * 0.35) * 255
            data[offset + 2] = grain(x, y) * 255
            data[offset + 3] = streak(x, (y / 8) | 0) * 255
        }
    }
    const texture = new DataTexture(data, NOISE_SIZE, NOISE_SIZE, RGBAFormat)
    texture.wrapS = RepeatWrapping
    texture.wrapT = RepeatWrapping
    texture.magFilter = LinearFilter
    texture.minFilter = LinearMipmapLinearFilter
    texture.generateMipmaps = true
    texture.anisotropy = 4
    texture.needsUpdate = true
    return texture
}
