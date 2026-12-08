/**
 * Tiro com as duas mãos, a partir dos landmarks já rotulados pelo lado do jogador:
 * a mão esquerda define a força pela altura no quadro, o indicador da direita
 * define a direção e um joinha de qualquer mão solta a bolinha; o estalo (punho
 * fechado seguido de joinha na mesma mão) solta na hora. Função pura, sem
 * DOM e sem dependência do MediaPipe; coordenadas da imagem crua (não espelhada).
 */
import { type Vec } from './physics.js'
import { DEFAULT_SHOT, type ShotConfig } from './shot.js'

/** Ponto normalizado (0 a 1) de um landmark; compatível com os do MediaPipe. */
export interface HandPoint {
    x: number
    y: number
}

/** Lado da mão do ponto de vista do jogador. */
export type HandSide = 'left' | 'right'

/** Mão de um quadro, já com o lado do jogador e o gesto pronto reconhecido. */
export interface LabeledHand {
    side: HandSide
    landmarks: readonly HandPoint[]
    gesture: { name: string; score: number } | null
}

/** Limiares do controle; palpites a calibrar com a câmera real. */
export interface TwoHandConfig {
    /** Altura da palma (0 = topo da imagem) em que a força é 0%. */
    bottom: number
    /** Altura da palma em que a força é 100%. */
    top: number
    /** Peso do quadro novo na média exponencial da força (0 a 1). */
    smoothing: number
    /** Comprimento mínimo do indicador, em escalas da mão, para valer como direção. */
    minPointerRatio: number
    /** Gesto pronto que solta a bolinha. */
    releaseGesture: string
    /** Pontuação mínima do gesto de soltar. */
    releaseScore: number
    /** Quadros seguidos com o gesto para disparar. */
    releaseFrames: number
    /** Quanto antes do início do gesto a força e a direção são travadas. */
    lockBackMs: number
    /** Janela de leituras guardadas para a trava. */
    historyMs: number
    /** Força abaixo da qual não há tiro. */
    minPower: number
    /** Gesto pronto do punho que, seguido do joinha na mesma mão, faz o estalo. */
    fistGesture: string
    /** Quadros seguidos de punho para armar o estalo. */
    fistFrames: number
    /** Tempo máximo entre o último quadro do punho e o joinha do estalo. */
    snapWindowMs: number
}

export const DEFAULT_TWO_HAND: TwoHandConfig = {
    bottom: 0.8,
    top: 0.2,
    smoothing: 0.35,
    minPointerRatio: 0.6,
    releaseGesture: 'Thumb_Up',
    releaseScore: 0.6,
    releaseFrames: 3,
    lockBackMs: 150,
    historyMs: 250,
    minPower: 0.01,
    fistGesture: 'Closed_Fist',
    fistFrames: 2,
    snapWindowMs: 600,
}

/** O que falta para o tiro sair quando o jogador faz o joinha. */
export type ShotMissing = 'direction' | 'power'

/** Gesto que soltou a bolinha: joinha simples ou estalo (punho seguido de joinha). */
export type ReleaseTrigger = 'thumb' | 'snap'

/** Tiro solto: força de 0 a 1, direção unitária no campo e o gesto que o soltou. */
export interface TwoHandFire {
    power: number
    direction: Vec
    trigger: ReleaseTrigger
}

/** Leitura de um quadro. */
export interface TwoHandReading {
    /** Força suavizada atual, de 0 a 1. */
    power: number
    /** Direção unitária atual no campo, ou `null` se ainda não apontou nesta vez. */
    direction: Vec | null
    leftVisible: boolean
    rightVisible: boolean
    /** Há um joinha em andamento. */
    releasing: boolean
    /** Por que o joinha não disparou; `null` quando nada falta. */
    missing: ShotMissing | null
    /** Tiro solto neste quadro. */
    fired: TwoHandFire | null
}

export interface TwoHandFrame {
    hands: readonly LabeledHand[]
    /** Largura sobre altura da imagem. */
    aspect: number
    nowMs: number
    /** É a vez do jogador e as bolinhas estão paradas. */
    armed: boolean
}

export interface TwoHandShot {
    update(frame: TwoHandFrame): TwoHandReading
    /** Nova vez: esquece a direção e exige desfazer um joinha mantido; a força fica. */
    resetTurn(): void
}

const WRIST = 0
const INDEX_MCP = 5
const INDEX_TIP = 8
const MIDDLE_MCP = 9
const PALM = [0, 5, 9, 13, 17] as const

function palmHeight(landmarks: readonly HandPoint[]): number | null {
    let sum = 0
    for (const index of PALM) {
        const point = landmarks[index]
        if (!point) return null
        sum += point.y
    }
    return sum / PALM.length
}

/** Sentido do indicador no campo: espelha x como o preview e corrige a proporção. */
function pointer(landmarks: readonly HandPoint[], aspect: number, minRatio: number): Vec | null {
    const base = landmarks[INDEX_MCP]
    const tip = landmarks[INDEX_TIP]
    const wrist = landmarks[WRIST]
    const middle = landmarks[MIDDLE_MCP]
    if (!base || !tip || !wrist || !middle) return null
    const x = -(tip.x - base.x) * aspect
    const y = tip.y - base.y
    const length = Math.hypot(x, y)
    const scale = Math.hypot((middle.x - wrist.x) * aspect, middle.y - wrist.y)
    if (!(length > 0) || length < minRatio * scale) return null
    return { x: x / length, y: y / length }
}

interface Sample {
    at: number
    power: number
    direction: Vec | null
}

/** Punho em andamento ou recém-desfeito numa mão, candidato ao estalo. */
interface FistRun {
    frames: number
    lastAt: number
    /** Força e direção de antes de o punho começar. */
    lock: Sample
}

const SIDES: readonly HandSide[] = ['left', 'right']

export function createTwoHandShot(overrides: Partial<TwoHandConfig> = {}): TwoHandShot {
    const config = { ...DEFAULT_TWO_HAND, ...overrides }
    let power: number | null = null
    let direction: Vec | null = null
    let history: Sample[] = []
    let lock: Sample | null = null
    let thumbFrames = 0
    // Joinha já usado (disparou, foi recusado ou veio fora da vez): só re-arma ao desfazer.
    let latched = false
    let missing: ShotMissing | null = null
    const fists: Record<HandSide, FistRun | null> = { left: null, right: null }
    const fistNow: Record<HandSide, boolean> = { left: false, right: false }

    /** Tiro com a trava dada, ou o motivo de não sair (`fired` nulo). */
    function release(chosen: Sample, armed: boolean, trigger: ReleaseTrigger): TwoHandFire | null {
        latched = true
        missing = null
        if (!armed) return null
        if (!chosen.direction) missing = 'direction'
        else if (chosen.power < config.minPower) missing = 'power'
        else return { power: chosen.power, direction: chosen.direction, trigger }
        return null
    }

    function lockedSample(nowMs: number): Sample {
        const target = nowMs - config.lockBackMs
        let chosen: Sample | null = null
        for (const sample of history) {
            if (sample.at <= target) chosen = sample
        }
        return chosen ?? history[0] ?? { at: nowMs, power: power ?? 0, direction }
    }

    function update({ hands, aspect, nowMs, armed }: TwoHandFrame): TwoHandReading {
        const lefts = hands.filter((hand) => hand.side === 'left')
        const rights = hands.filter((hand) => hand.side === 'right')
        const shows = (hand: LabeledHand, gesture: string) =>
            hand.gesture?.name === gesture && hand.gesture.score >= config.releaseScore
        const thumb = hands.some((hand) => shows(hand, config.releaseGesture))
        const thumbSides = SIDES.filter((side) => hands.some((hand) => hand.side === side && shows(hand, config.releaseGesture)))

        if (thumb && thumbFrames === 0) lock = lockedSample(nowMs)

        // Punho por mão, só na vez: trava a mira de antes de a mão começar a fechar.
        for (const side of SIDES) {
            const fist = armed && hands.some((hand) => hand.side === side && shows(hand, config.fistGesture))
            if (fist) {
                const run = fists[side]
                fists[side] = fistNow[side] && run
                    ? { ...run, frames: run.frames + 1, lastAt: nowMs }
                    : { frames: 1, lastAt: nowMs, lock: lockedSample(nowMs) }
            } else if (!armed) {
                fists[side] = null
            }
            fistNow[side] = fist
        }

        // Mesma lateralidade em duas mãos: o quadro não vale para força e direção.
        if (lefts.length === 1 && rights.length <= 1) {
            const height = palmHeight(lefts[0].landmarks)
            if (height !== null) {
                const raw = Math.min(Math.max((config.bottom - height) / (config.bottom - config.top), 0), 1)
                power = power === null ? raw : power + config.smoothing * (raw - power)
            }
        }
        if (rights.length === 1 && lefts.length <= 1) {
            direction = pointer(rights[0].landmarks, aspect, config.minPointerRatio) ?? direction
        }

        history.push({ at: nowMs, power: power ?? 0, direction })
        history = history.filter((sample) => sample.at >= nowMs - config.historyMs)

        let fired: TwoHandFire | null = null
        if (!thumb) {
            thumbFrames = 0
            latched = false
            lock = null
            missing = null
        } else {
            thumbFrames += 1
            // Estalo: joinha na mesma mão de um punho sustentado e recente sai na hora.
            const snap = latched
                ? undefined
                : thumbSides
                      .map((side) => fists[side])
                      .find(
                          (run) =>
                              run !== null &&
                              run.frames >= config.fistFrames &&
                              nowMs - run.lastAt <= config.snapWindowMs,
                      )
            if (snap) {
                fired = release(snap.lock, armed, 'snap')
            } else if (thumbFrames >= config.releaseFrames && !latched) {
                fired = release(lock ?? lockedSample(nowMs), armed, 'thumb')
            }
            if (latched) {
                fists.left = null
                fists.right = null
            }
        }

        return {
            power: power ?? 0,
            direction,
            leftVisible: lefts.length > 0,
            rightVisible: rights.length > 0,
            releasing: thumbFrames > 0,
            missing,
            fired,
        }
    }

    function resetTurn(): void {
        direction = null
        history = []
        lock = null
        missing = null
        latched = thumbFrames > 0
        fists.left = null
        fists.right = null
    }

    return { update, resetTurn }
}

/**
 * Velocidade do tiro: a força vai linearmente do piso ao teto de `DEFAULT_SHOT`
 * (`gain·minPull` a `gain·maxPull`, 150 a 1100 por padrão), o mesmo teto do bot.
 */
export function shotVelocity(direction: Vec, power: number, shot: ShotConfig = DEFAULT_SHOT): Vec {
    const min = shot.gain * shot.minPull
    const max = shot.gain * shot.maxPull
    const speed = min + Math.min(Math.max(power, 0), 1) * (max - min)
    return { x: direction.x * speed, y: direction.y * speed }
}
