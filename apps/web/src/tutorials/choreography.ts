/**
 * Roteiros dos tutoriais: para cada instante, as mãos sintéticas em cena. O mesmo roteiro
 * alimenta o detector simulado (o jogo reage de verdade) e a mão animada desenhada por cima.
 */
import { CURLS, type HandPose, mixCurl } from './handModel.js'

/** Mão em cena; `label` segue a lateralidade do MediaPipe (rotulada como imagem espelhada). */
export interface SceneHand {
    pose: HandPose
    label: 'Left' | 'Right'
    /** Opacidade da mão desenhada; a mão só é entregue ao detector com opacidade cheia. */
    opacity: number
}

export interface Scene {
    /** Duração total do roteiro, em ms. */
    duration: number
    hands(t: number): SceneHand[]
    /** Legenda curta do passo corrente, desenhada junto da mão. */
    caption(t: number): string | null
    /** Orientação da cabeça em graus; sem ela, o rosto fica parado de frente. */
    face?(t: number): HeadPose
}

/** Cabeça girada para os lados (`yaw`) e para cima ou para baixo (`pitch`), em graus. */
export interface HeadPose {
    yaw: number
    pitch: number
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
/** Progresso suavizado (0 a 1) de `t` entre `from` e `to`. */
export function ease(t: number, from: number, to: number): number {
    const k = clamp01((t - from) / (to - from))
    return k * k * (3 - 2 * k)
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

/** Passo da legenda: vale de `from` até o próximo passo. */
type Step = readonly [from: number, text: string | null]
function captionAt(steps: readonly Step[], t: number): string | null {
    let text: string | null = null
    for (const [from, value] of steps) if (t >= from) text = value
    return text
}

/** A mão direita da pessoa é rotulada `Left` pelo MediaPipe (imagem espelhada). */
const RIGHT = 'Left'
const LEFT = 'Right'

function pose(partial: Partial<HandPose> & Pick<HandPose, 'x' | 'y'>): HandPose {
    return { size: 0.15, rotation: 0, curl: CURLS.open, pinch: 0, ...partial }
}

/** Entrada e saída pela base da tela, com a opacidade acompanhando. */
function presence(t: number, enter: number, leave: number, duration: number) {
    const inK = ease(t, enter, enter + 500)
    const outK = ease(t, leave, leave + 500)
    return {
        lift: (1 - inK) * 0.45 + outK * 0.45,
        opacity: t > duration ? 0 : Math.min(inK, 1 - outK),
    }
}

/**
 * Bolita, tiro de pinça na Bete: fecha a pinça, puxa a mão para longe do alvo (como um
 * estilingue) e abre os dedos. A bolinha de tiro fica à esquerda e o alvo à direita.
 */
export const bolitaPinch: Scene = {
    duration: 6200,
    hands(t) {
        const { lift, opacity } = presence(t, 0, 4300, this.duration)
        const pinch = ease(t, 700, 1100) * (1 - ease(t, 2900, 3000))
        const pull = ease(t, 1400, 2500)
        return [
            {
                label: RIGHT,
                opacity,
                pose: pose({
                    x: lerp(0.36, 0.2, pull),
                    y: 0.74 + lift,
                    size: 0.17,
                    rotation: -12,
                    pinch,
                }),
            },
        ]
    },
    caption: (t) =>
        captionAt(
            [
                [0, 'Mão aberta diante da câmera'],
                [700, 'Feche a pinça'],
                [1400, 'Puxe para longe do alvo'],
                [2900, 'Abra os dedos: tiro!'],
                [4300, null],
            ],
            t,
        ),
}

/** Gesto de teia mantido entre `on` e `off`, com transição curta nas pontas. */
const held = (t: number, on: number, off: number) => ease(t, on, on + 250) * (1 - ease(t, off, off + 200))

/**
 * Janelas em que cada mão segura a teia: a direita e depois a esquerda. A teia nova sai
 * quando a anterior solta; o roteiro termina antes de o balanço chegar a um prédio, onde a
 * palma aberta agarraria a parede.
 */
const RIGHT_WEBS = [[2600, 4200]] as const
const LEFT_WEBS = [[900, 2700]] as const

/**
 * Teia Urbana: com as duas mãos à vista, a pose de teia (indicador e mindinho esticados)
 * lança a teia da mão erguida e a palma aberta solta. As mãos alternam como num balanço.
 */
export const teiaWeb: Scene = {
    duration: 5600,
    hands(t) {
        const { lift, opacity } = presence(t, 0, 4900, this.duration)
        const side = (label: SceneHand['label'], webs: readonly (readonly [number, number])[]) => {
            const web = Math.max(...webs.map(([on, off]) => held(t, on, off)))
            const left = label === LEFT
            return {
                label,
                opacity,
                pose: pose({
                    x: left ? 0.3 : 0.7,
                    y: 0.86 - web * 0.16 + lift,
                    size: 0.13,
                    rotation: (left ? -1 : 1) * (16 - web * 10),
                    curl: mixCurl(CURLS.open, CURLS.web, web),
                    left,
                }),
            }
        }
        return [side(RIGHT, RIGHT_WEBS), side(LEFT, LEFT_WEBS)]
    },
    caption: (t) =>
        captionAt(
            [
                [0, 'Mostre as duas mãos'],
                [900, 'Indicador e mindinho: teia!'],
                [2600, 'Alterne as mãos para balançar'],
                [4200, 'Palma aberta solta a teia'],
                [5100, null],
            ],
            t,
        ),
}

/**
 * Calibragem da Teia Urbana, antes da gravação: rosto parado, cabeça para a esquerda, a
 * direita, cima e baixo (voltando ao centro entre elas) e, por fim, as duas palmas abertas.
 */
const LOOKS: readonly HeadPose[] = [
    { yaw: 0, pitch: 0 },
    { yaw: 16, pitch: 0 },
    { yaw: 0, pitch: 0 },
    { yaw: -16, pitch: 0 },
    { yaw: 0, pitch: 0 },
    { yaw: 0, pitch: 16 },
    { yaw: 0, pitch: 0 },
    { yaw: 0, pitch: -16 },
    { yaw: 0, pitch: 0 },
]
const LOOK_MS = 900
const LOOKS_END = 600 + LOOKS.length * LOOK_MS

export const teiaCalibration: Scene = {
    duration: LOOKS_END + 1800,
    hands(t) {
        const opacity = t >= LOOKS_END ? ease(t, LOOKS_END, LOOKS_END + 1) : 0
        return [
            { label: RIGHT, opacity, pose: pose({ x: 0.7, y: 0.72, size: 0.14 }) },
            { label: LEFT, opacity, pose: pose({ x: 0.3, y: 0.72, size: 0.14, left: true }) },
        ]
    },
    caption: () => null,
    face(t) {
        const index = Math.min(LOOKS.length - 1, Math.floor(Math.max(0, t - 600) / LOOK_MS))
        return LOOKS[index] ?? { yaw: 0, pitch: 0 }
    },
}

export const SCENES = { bolitaPinch, teiaCalibration, teiaWeb } as const
export type SceneName = keyof typeof SCENES
