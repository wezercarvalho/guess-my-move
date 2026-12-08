import { describe, expect, it } from 'vitest'

import {
    DEFAULT_TWO_HAND,
    type HandSide,
    type LabeledHand,
    type TwoHandReading,
    createTwoHandShot,
    shotVelocity,
} from '../src/twoHand.js'

const ASPECT = 4 / 3

/**
 * Mão com 21 pontos na imagem crua (não espelhada): a palma (média do pulso e das
 * bases dos dedos) fica na altura `y`; o indicador vai da base (5) até a ponta (8)
 * deslocado por `point`. Escala pulso→base do médio de 0,16 na vertical.
 */
function hand(
    side: HandSide,
    options: { y?: number; x?: number; point?: { x: number; y: number }; gesture?: string; score?: number } = {},
): LabeledHand {
    const { y = 0.5, x = 0.5, point = { x: 0, y: -0.15 }, gesture, score = 0.9 } = options
    const landmarks = Array.from({ length: 21 }, () => ({ x, y }))
    landmarks[0] = { x, y: y + 0.08 }
    landmarks[9] = { x, y: y - 0.08 }
    landmarks[8] = { x: x + point.x, y: y + point.y }
    return { side, landmarks, gesture: gesture ? { name: gesture, score } : null }
}

const left = (y: number, gesture?: string) => hand('left', { y, ...(gesture ? { gesture } : {}) })
const right = (point: { x: number; y: number }, gesture?: string) =>
    hand('right', { point, ...(gesture ? { gesture } : {}) })

/** Alimenta quadros a cada 33 ms e devolve a última leitura. */
function feed(
    shot: ReturnType<typeof createTwoHandShot>,
    frames: LabeledHand[][],
    options: { start?: number; armed?: boolean } = {},
): { last: TwoHandReading; all: TwoHandReading[]; end: number } {
    const { start = 0, armed = true } = options
    const all = frames.map((hands, index) => shot.update({ hands, aspect: ASPECT, nowMs: start + index * 33, armed }))
    return { last: all[all.length - 1], all, end: start + frames.length * 33 }
}

const repeat = <T>(value: T, count: number): T[] => Array.from({ length: count }, () => value)

describe('força pela altura da mão esquerda (US-001)', () => {
    it('na faixa inferior a força é 0% e na superior é 100%', () => {
        const low = createTwoHandShot()
        expect(feed(low, repeat([left(0.9)], 30)).last.power).toBeCloseTo(0, 3)
        const high = createTwoHandShot()
        expect(feed(high, repeat([left(0.1)], 30)).last.power).toBeCloseTo(1, 3)
    })

    it('entre as faixas a força varia continuamente com a altura', () => {
        const readings = [0.7, 0.5, 0.3].map((y) => feed(createTwoHandShot(), repeat([left(y)], 30)).last.power)
        expect(readings[0]).toBeCloseTo(1 / 6, 2)
        expect(readings[1]).toBeCloseTo(0.5, 2)
        expect(readings[2]).toBeCloseTo(5 / 6, 2)
    })

    it('o tremor da mão parada não faz a barra oscilar mais que 2 pontos', () => {
        const shot = createTwoHandShot()
        feed(shot, repeat([left(0.5)], 30))
        const jitter = Array.from({ length: 30 }, (_, i) => [left(0.5 + (i % 2 === 0 ? 0.01 : -0.01))])
        const powers = feed(shot, jitter, { start: 1000 }).all.map((r) => r.power)
        expect(Math.max(...powers) - Math.min(...powers)).toBeLessThan(0.02)
    })

    it('sem a mão esquerda, a força mantém o último valor e avisa que a mão sumiu', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat([left(0.3)], 30))
        const before = shot.update({ hands: [left(0.3)], aspect: ASPECT, nowMs: end, armed: true }).power
        const gone = feed(shot, repeat([], 5), { start: end + 33 }).last
        expect(gone.power).toBeCloseTo(before, 6)
        expect(gone.leftVisible).toBe(false)
    })
})

describe('direção pelo indicador da mão direita (US-002)', () => {
    it('indicador para cima aponta a seta para cima no campo', () => {
        const { last } = feed(createTwoHandShot(), [[right({ x: 0, y: -0.15 })]])
        expect(last.direction?.x).toBeCloseTo(0, 6)
        expect(last.direction?.y).toBeCloseTo(-1, 6)
    })

    it('indicador para a esquerda da tela espelhada aponta a seta para a esquerda', () => {
        // Na imagem crua a ponta fica à direita da base; no espelho, à esquerda.
        const { last } = feed(createTwoHandShot(), [[right({ x: 0.15, y: 0 })]])
        expect(last.direction?.x).toBeCloseTo(-1, 6)
        expect(last.direction?.y).toBeCloseTo(0, 6)
    })

    it('a direção é corrigida pela proporção da imagem', () => {
        const { last } = feed(createTwoHandShot(), [[right({ x: -0.15, y: -0.2 })]])
        const expected = Math.atan2(-0.2, 0.15 * ASPECT)
        expect(Math.atan2(last.direction?.y ?? 0, last.direction?.x ?? 0)).toBeCloseTo(expected, 6)
    })

    it('dedo curto (apontando para a câmera) não muda a direção', () => {
        const shot = createTwoHandShot()
        feed(shot, [[right({ x: 0, y: -0.15 })]])
        const { last } = feed(shot, [[right({ x: 0.02, y: 0.01 })]], { start: 100 })
        expect(last.direction?.y).toBeCloseTo(-1, 6)
    })

    it('sem a mão direita, a direção mantém a última e avisa que a mão sumiu; a força não muda', () => {
        const shot = createTwoHandShot()
        feed(shot, repeat([left(0.5), right({ x: 0, y: -0.15 })], 20))
        const { last } = feed(shot, repeat([left(0.5)], 3), { start: 1000 })
        expect(last.direction?.y).toBeCloseTo(-1, 6)
        expect(last.rightVisible).toBe(false)
        expect(last.power).toBeCloseTo(0.5, 2)
    })

    it('duas mãos com a mesma lateralidade no quadro são ignoradas para força e direção', () => {
        const shot = createTwoHandShot()
        feed(shot, repeat([left(0.5), right({ x: 0, y: -0.15 })], 30))
        const { last } = feed(shot, repeat([left(0.1), left(0.1)], 10), { start: 1000 })
        expect(last.power).toBeCloseTo(0.5, 2)
    })
})

describe('soltura por joinha (US-003)', () => {
    const aim = [left(0.5), right({ x: 0, y: -0.15 })]

    it('joinha da mão direita, sustentado, dispara uma vez com força e direção', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        const { all } = feed(shot, repeat([left(0.5), right({ x: 0, y: -0.15 }, 'Thumb_Up')], 10), { start: end })
        const fired = all.filter((r) => r.fired)
        expect(fired).toHaveLength(1)
        expect(fired[0]?.fired?.power).toBeCloseTo(0.5, 2)
        expect(fired[0]?.fired?.direction.y).toBeCloseTo(-1, 6)
        // Só dispara depois do mínimo de quadros sustentados.
        expect(all.findIndex((r) => r.fired)).toBe(DEFAULT_TWO_HAND.releaseFrames - 1)
    })

    it('joinha da mão esquerda também dispara', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        const { all } = feed(shot, repeat([left(0.5, 'Thumb_Up'), right({ x: 0, y: -0.15 })], 5), { start: end })
        expect(all.some((r) => r.fired)).toBe(true)
    })

    it('joinha com score baixo não conta', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        const weak = hand('right', { point: { x: 0, y: -0.15 }, gesture: 'Thumb_Up', score: 0.4 })
        const { all } = feed(shot, repeat([left(0.5), weak], 10), { start: end })
        expect(all.some((r) => r.fired)).toBe(false)
    })

    it('usa a força e a direção de antes do gesto, não as do quadro do joinha', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        // Ao fechar para o joinha a mão desce e o indicador entorta.
        const closing = [left(0.8, 'Thumb_Up'), right({ x: 0.15, y: 0 }, 'Thumb_Up')]
        const { all } = feed(shot, repeat(closing, 5), { start: end })
        const fired = all.find((r) => r.fired)?.fired
        expect(fired?.power).toBeCloseTo(0.5, 2)
        expect(fired?.direction.y).toBeCloseTo(-1, 6)
    })

    it('sem direção lida na vez, não dispara e diz que falta apontar', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat([left(0.5)], 30))
        const { all, last } = feed(shot, repeat([left(0.5, 'Thumb_Up')], 5), { start: end })
        expect(all.some((r) => r.fired)).toBe(false)
        expect(last.missing).toBe('direction')
    })

    it('com força 0%, não dispara e diz que falta força', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat([left(0.95), right({ x: 0, y: -0.15 })], 30))
        const { all, last } = feed(shot, repeat([left(0.95), right({ x: 0, y: -0.15 }, 'Thumb_Up')], 5), { start: end })
        expect(all.some((r) => r.fired)).toBe(false)
        expect(last.missing).toBe('power')
    })

    it('joinha mantido não dispara de novo, nem depois de virar a vez', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        const thumb = [left(0.5), right({ x: 0, y: -0.15 }, 'Thumb_Up')]
        const first = feed(shot, repeat(thumb, 10), { start: end })
        expect(first.all.filter((r) => r.fired)).toHaveLength(1)
        shot.resetTurn()
        const aimAgain = feed(shot, repeat(aim.map((h) => ({ ...h, gesture: { name: 'Thumb_Up', score: 0.9 } })), 10), {
            start: first.end,
        })
        expect(aimAgain.all.some((r) => r.fired)).toBe(false)
        // Desfeito o joinha, o próximo dispara.
        const released = feed(shot, repeat(aim, 10), { start: aimAgain.end })
        const again = feed(shot, repeat(thumb, 5), { start: released.end })
        expect(again.all.some((r) => r.fired)).toBe(true)
    })

    it('joinha fora da vez é ignorado e não fica guardado para depois', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        const thumb = [left(0.5), right({ x: 0, y: -0.15 }, 'Thumb_Up')]
        const waiting = feed(shot, repeat(thumb, 10), { start: end, armed: false })
        expect(waiting.all.some((r) => r.fired)).toBe(false)
        const nowArmed = feed(shot, repeat(thumb, 10), { start: waiting.end })
        expect(nowArmed.all.some((r) => r.fired)).toBe(false)
    })

    it('a nova vez exige apontar de novo, mas mantém a força', () => {
        const shot = createTwoHandShot()
        feed(shot, repeat(aim, 30))
        shot.resetTurn()
        const reading = shot.update({ hands: [], aspect: ASPECT, nowMs: 5000, armed: true })
        expect(reading.direction).toBeNull()
        expect(reading.power).toBeCloseTo(0.5, 2)
    })
})

describe('shotVelocity (FR-010)', () => {
    it('força mínima vale 150 unid/s e máxima 1100, na direção dada', () => {
        const slow = shotVelocity({ x: 0, y: -1 }, 0)
        const fast = shotVelocity({ x: 1, y: 0 }, 1)
        expect(slow).toEqual({ x: 0, y: -150 })
        expect(fast.x).toBeCloseTo(1100, 6)
        expect(fast.y).toBeCloseTo(0, 6)
    })

    it('força intermediária interpola linearmente', () => {
        expect(shotVelocity({ x: 1, y: 0 }, 0.5).x).toBeCloseTo(625, 6)
    })
})

describe('estalo: punho fechado seguido de joinha (FR-014, FR-015)', () => {
    const aim = [left(0.5), right({ x: 0, y: -0.15 })]
    const fistRight = [left(0.5), right({ x: 0, y: -0.15 }, 'Closed_Fist')]
    const thumbRight = [left(0.5), right({ x: 0, y: -0.15 }, 'Thumb_Up')]

    it('dispara no primeiro quadro do joinha depois do punho na mesma mão', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        const fist = feed(shot, repeat(fistRight, 3), { start: end })
        expect(fist.all.some((r) => r.fired)).toBe(false)
        const { all } = feed(shot, repeat(thumbRight, 3), { start: fist.end })
        expect(all[0]?.fired?.trigger).toBe('snap')
        expect(all.filter((r) => r.fired)).toHaveLength(1)
    })

    it('usa a força e a direção de antes de o punho começar', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        // Ao fechar o punho a mão esquerda desce e o indicador da direita entorta.
        const closing = [left(0.8), right({ x: 0.15, y: 0 }, 'Closed_Fist')]
        const fist = feed(shot, repeat(closing, 4), { start: end })
        const { all } = feed(shot, [[left(0.8), right({ x: 0.15, y: 0 }, 'Thumb_Up')]], { start: fist.end })
        expect(all[0]?.fired?.power).toBeCloseTo(0.5, 2)
        expect(all[0]?.fired?.direction.y).toBeCloseTo(-1, 6)
    })

    it('o joinha simples continua valendo, com a confirmação de quadros', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        const { all } = feed(shot, repeat(thumbRight, 5), { start: end })
        expect(all[0]?.fired).toBeNull()
        expect(all.find((r) => r.fired)?.fired?.trigger).toBe('thumb')
    })

    it('punho numa mão e joinha na outra não é estalo', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        const fist = feed(shot, repeat([left(0.5, 'Closed_Fist'), right({ x: 0, y: -0.15 })], 3), { start: end })
        const { all } = feed(shot, repeat(thumbRight, 5), { start: fist.end })
        expect(all[0]?.fired).toBeNull()
        expect(all.find((r) => r.fired)?.fired?.trigger).toBe('thumb')
    })

    it('joinha fora da janela depois do punho não é estalo', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        const fist = feed(shot, repeat(fistRight, 3), { start: end })
        const pause = feed(shot, repeat(aim, 25), { start: fist.end })
        const { all } = feed(shot, repeat(thumbRight, 5), { start: pause.end })
        expect(all[0]?.fired).toBeNull()
        expect(all.find((r) => r.fired)?.fired?.trigger).toBe('thumb')
    })

    it('punho de um quadro só não arma o estalo', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        const fist = feed(shot, [fistRight], { start: end })
        const { all } = feed(shot, repeat(thumbRight, 5), { start: fist.end })
        expect(all[0]?.fired).toBeNull()
    })

    it('punho fechado fora da vez não arma o estalo para a vez seguinte', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat(aim, 30))
        const fist = feed(shot, repeat(fistRight, 3), { start: end, armed: false })
        const { all } = feed(shot, repeat(thumbRight, 5), { start: fist.end })
        expect(all[0]?.fired).toBeNull()
    })

    it('estalo sem direção lida não dispara e diz que falta apontar', () => {
        const shot = createTwoHandShot()
        const { end } = feed(shot, repeat([left(0.5)], 30))
        const fist = feed(shot, repeat([left(0.5, 'Closed_Fist')], 3), { start: end })
        const { all } = feed(shot, [[left(0.5, 'Thumb_Up')]], { start: fist.end })
        expect(all[0]?.fired).toBeNull()
        expect(all[0]?.missing).toBe('direction')
    })
})
