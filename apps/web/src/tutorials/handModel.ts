/**
 * Mão sintética para os tutoriais do README: gera os 21 landmarks no formato do MediaPipe
 * a partir de uma pose descrita em poucos números. Função pura, sem DOM, usada só pelo
 * gerador de tutoriais (`apps/web/scripts/capture-tutorials.mjs`); não entra em nenhuma página.
 */

/** Ponto 2D; os landmarks saem normalizados (0 a 1) como os do MediaPipe. */
export interface Point {
    x: number
    y: number
}

/** Quanto cada dedo está dobrado: 0 esticado, 1 dobrado sobre a palma. */
export interface FingerCurl {
    thumb: number
    index: number
    middle: number
    ring: number
    pinky: number
}

/**
 * Pose na tela espelhada, como a pessoa se vê na prévia da câmera. `x` vai de 0 (esquerda)
 * a 1 (direita) e `y` de 0 (topo) a 1 (base); `size` é a palma (pulso até a base do dedo
 * médio) em frações da altura; `rotation` inclina a mão em graus no sentido horário.
 */
export interface HandPose {
    x: number
    y: number
    size: number
    rotation: number
    curl: FingerCurl
    /** 0 aberta, 1 com as pontas do polegar e do indicador juntas. */
    pinch: number
    /** Mão esquerda da pessoa: o polegar fica do outro lado. */
    left?: boolean
}

type Joints = readonly [Point, Point, Point, Point]

const p = (x: number, y: number): Point => ({ x, y })

/** Mão direita aberta, palma para a câmera, em unidades de palma; `y` negativo sobe. */
const OPEN = {
    thumb: [p(-0.42, -0.16), p(-0.78, -0.3), p(-1.06, -0.38), p(-1.3, -0.45)],
    index: [p(-0.32, -0.95), p(-0.36, -1.32), p(-0.38, -1.56), p(-0.39, -1.77)],
    middle: [p(0, -1), p(0, -1.42), p(0, -1.68), p(0, -1.92)],
    ring: [p(0.28, -0.93), p(0.31, -1.29), p(0.33, -1.53), p(0.34, -1.71)],
    pinky: [p(0.52, -0.8), p(0.6, -1.06), p(0.65, -1.24), p(0.68, -1.4)],
} satisfies Record<keyof FingerCurl, Joints>

/** Polegar e indicador da pinça fechada: as pontas se tocam diante da palma. */
const PINCH = {
    thumb: [p(-0.38, -0.18), p(-0.62, -0.44), p(-0.7, -0.72), p(-0.64, -0.99)],
    index: [p(-0.32, -0.95), p(-0.44, -1.27), p(-0.6, -1.24), p(-0.65, -1.04)],
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const mix = (a: Point, b: Point, t: number): Point => p(lerp(a.x, b.x, t), lerp(a.y, b.y, t))
const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/**
 * Dedo dobrado visto de frente: a falange aponta para a câmera, então a ponta recua para
 * a palma, abaixo da base do dedo. O polegar dobra para o centro da palma.
 */
function curled(finger: keyof FingerCurl, joints: Joints): Joints {
    const [base] = joints
    if (finger === 'thumb')
        return [base, p(-0.45, -0.45), p(-0.3, -0.62), p(-0.12, -0.66)]
    const up = (k: number) => p(base.x * (1 - k * 0.15), base.y * (1 + k))
    return [base, up(0.16), up(0.04), up(-0.22)]
}

const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const

/** Os 21 pontos da pose na tela espelhada, ainda em unidades de palma e sem rotação. */
function localJoints(pose: HandPose): Point[] {
    const points: Point[] = [p(0, 0)]
    for (const finger of FINGERS) {
        const open = OPEN[finger]
        const amount = clamp01(pose.curl[finger])
        let joints = open.map((point, i) =>
            mix(point, curled(finger, open)[i] ?? point, amount),
        )
        if (finger === 'thumb' || finger === 'index') {
            const target = PINCH[finger]
            const t = clamp01(pose.pinch)
            joints = joints.map((point, i) => mix(point, target[i] ?? point, t))
        }
        points.push(...joints)
    }
    return points
}

/**
 * Landmarks no formato do MediaPipe: normalizados pelo quadro cru da câmera (sem espelho),
 * por isso o `x` sai invertido. `aspect` é largura/altura do vídeo.
 */
export function handLandmarks(pose: HandPose, aspect: number): Point[] {
    const angle = (pose.rotation * Math.PI) / 180
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const side = pose.left ? -1 : 1
    return localJoints(pose).map(({ x, y }) => {
        const lx = x * side * pose.size
        const ly = y * pose.size
        const sx = pose.x * aspect + lx * cos - ly * sin
        const sy = pose.y + lx * sin + ly * cos
        return p(1 - sx / aspect, sy)
    })
}

/** Curvaturas prontas dos gestos usados nos tutoriais. */
export const CURLS = {
    open: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 },
    fist: { thumb: 1, index: 1, middle: 1, ring: 1, pinky: 1 },
    /** Indicador e mindinho esticados, polegar para fora: a pose de lançar teia. */
    web: { thumb: 0, index: 0, middle: 1, ring: 1, pinky: 0 },
} as const satisfies Record<string, FingerCurl>

/** Mistura duas curvaturas (0 é `a`, 1 é `b`). */
export function mixCurl(a: FingerCurl, b: FingerCurl, t: number): FingerCurl {
    const k = clamp01(t)
    return {
        thumb: lerp(a.thumb, b.thumb, k),
        index: lerp(a.index, b.index, k),
        middle: lerp(a.middle, b.middle, k),
        ring: lerp(a.ring, b.ring, k),
        pinky: lerp(a.pinky, b.pinky, k),
    }
}
