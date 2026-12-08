import { describe, expect, it } from 'vitest'
import {
    MEDIAPIPE_LABEL_IS_MIRRORED,
    MarblesHandInput,
    labelHands,
    playerSide,
} from './handInput.js'
import {
    aimingHands,
    pinchHand,
    playerHand,
    OPEN_RATIO,
    CLOSED_RATIO,
    FAKE_ASPECT,
} from '../test-utils/fakeHand.js'
import { type TrackedHand } from '../tracker/handTracker.js'
import type { Vec } from '@guess-my-move/marbles'
function pinch(input: MarblesHandInput, awaiting = true) {
    let time = 0
    const shots: Vec[] = []
    for (const sample of [
        { ratio: OPEN_RATIO, x: 400 },
        { ratio: CLOSED_RATIO, x: 400 },
        { ratio: CLOSED_RATIO, x: 250 },
        { ratio: CLOSED_RATIO, x: 250 },
        { ratio: OPEN_RATIO, x: 250 },
    ]) {
        time += 33
        const shot = input.update(
            [pinchHand({ ...sample, y: 300 })],
            FAKE_ASPECT,
            time,
            { x: 400, y: 300 },
            awaiting,
            'pinch',
        )
        if (shot) shots.push(shot)
    }
    return shots
}
describe('entrada de mão independente de captura', () => {
    it('produz um vetor de pinça e encerra a mira ao soltar', () => {
        const input = new MarblesHandInput(),
            shots = pinch(input)
        expect(shots).toHaveLength(1)
        expect(shots[0].x).toBeGreaterThan(0)
        expect(shots[0].y).toBeCloseTo(0)
        expect(input.aimView).toBeNull()
    })
    it('atualiza leitura sem atirar fora da própria vez e neutraliza perda de mão', () => {
        const input = new MarblesHandInput()
        expect(pinch(input, false)).toEqual([])
        expect(
            input.update(
                [],
                FAKE_ASPECT,
                200,
                { x: 400, y: 300 },
                true,
                'pinch',
            ),
        ).toBeNull()
        expect(input.reading?.handVisible).toBe(false)
        input.clearReadings()
        expect(input.reading).toBeNull()
    })
    it('a pinça lê só a primeira mão e não expõe o controle das duas mãos', () => {
        const input = new MarblesHandInput()
        input.update(
            [pinchHand({ ratio: OPEN_RATIO, x: 400, y: 300 }), playerHand('left')],
            FAKE_ASPECT,
            33,
            { x: 400, y: 300 },
            true,
            'pinch',
        )
        expect(input.reading?.handVisible).toBe(true)
        expect(input.controls).toBeNull()
        expect(input.debugHands).toEqual([])
    })
})

describe('lateralidade do ponto de vista do jogador', () => {
    it('o MediaPipe rotula supondo imagem espelhada: Right é a mão esquerda do jogador', () => {
        expect(MEDIAPIPE_LABEL_IS_MIRRORED).toBe(true)
        expect(playerSide('Right')).toBe('left')
        expect(playerSide('Left')).toBe('right')
        expect(playerSide(undefined)).toBeNull()
    })

    it('mãos sem lateralidade ficam de fora', () => {
        const unknown: TrackedHand = { landmarks: playerHand('left').landmarks }
        const labeled = labelHands([playerHand('left'), unknown, playerHand('right')])
        expect(labeled.map((hand) => hand.side)).toEqual(['left', 'right'])
    })
})

describe('entrada das duas mãos', () => {
    const SHOOTER = { x: 400, y: 300 }
    function run(
        input: MarblesHandInput,
        hands: TrackedHand[],
        frames: number,
        start: number,
        awaiting = true,
    ) {
        let fired: Vec | null = null
        for (let i = 0; i < frames; i++) {
            fired =
                input.update(hands, FAKE_ASPECT, start + i * 33, SHOOTER, awaiting, 'twoHand') ??
                fired
        }
        return { fired, end: start + frames * 33 }
    }

    it('expõe força, direção e mãos visíveis para a tela', () => {
        const input = new MarblesHandInput()
        run(input, aimingHands({ power: 0.5, point: { x: 0, y: -1 } }), 30, 0)
        expect(input.controls?.power).toBeCloseTo(0.5, 2)
        expect(input.controls?.direction?.y).toBeCloseTo(-1, 5)
        expect(input.controls?.leftVisible).toBe(true)
        expect(input.controls?.rightVisible).toBe(true)
        expect(input.aimView?.kind).toBe('twoHand')
        expect(input.reading).toBeNull()
        expect(input.debugHands).toEqual([
            { side: 'left', label: 'Right', gesture: null },
            { side: 'right', label: 'Left', gesture: null },
        ])
    })

    it('o joinha devolve o vetor de tiro na direção apontada e registra o gesto', () => {
        const input = new MarblesHandInput()
        const { end } = run(input, aimingHands({ power: 1, point: { x: 1, y: 0 } }), 30, 0)
        const { fired } = run(
            input,
            aimingHands({ power: 1, point: { x: 1, y: 0 }, thumb: true }),
            5,
            end,
        )
        expect(fired?.x).toBeCloseTo(1100, 0)
        expect(fired?.y).toBeCloseTo(0, 3)
        expect(input.lastTrigger).toBe('thumb')
    })

    it('fora da vez não dispara nem mostra mira, mas lê a força', () => {
        const input = new MarblesHandInput()
        const { end } = run(input, aimingHands(), 30, 0, false)
        const { fired } = run(input, aimingHands({ thumb: true }), 5, end, false)
        expect(fired).toBeNull()
        expect(input.aimView).toBeNull()
        expect(input.controls?.power).toBeGreaterThan(0)
    })

    it('ao começar a vez, a direção da vez anterior é esquecida', () => {
        const input = new MarblesHandInput()
        run(input, aimingHands(), 30, 0, false)
        input.update([playerHand('left')], FAKE_ASPECT, 2000, SHOOTER, true, 'twoHand')
        expect(input.controls?.direction).toBeNull()
    })

    it('limpar as leituras e trocar de sessão zeram o controle e o histórico', () => {
        const input = new MarblesHandInput()
        const { end } = run(input, aimingHands({ power: 1 }), 30, 0)
        run(input, aimingHands({ power: 1, thumb: true }), 5, end)
        input.clearReadings()
        expect(input.controls).toBeNull()
        expect(input.debugHands).toEqual([])
        expect(input.lastTrigger).toBe('thumb')
        input.resetForSession()
        expect(input.lastTrigger).toBeNull()
        expect(input.aimView).toBeNull()
    })
})
