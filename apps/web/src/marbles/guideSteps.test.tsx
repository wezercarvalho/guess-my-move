import { modes } from '@guess-my-move/marbles'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { STEPS, currentStep, guideHint, rulesText } from './guideSteps.js'
import { type TwoHandAimView } from './marblesController.js'
import { ShotGuide } from './ShotGuide.js'

const holeMode = modes.find((m) => m.id === 'hole')!.create()

/** Leitura das duas mãos: as duas à vista, força média e direção apontada. */
function controls(overrides: Partial<TwoHandAimView> = {}): TwoHandAimView {
    return {
        kind: 'twoHand',
        power: 0.5,
        direction: { x: 1, y: 0 },
        leftVisible: true,
        rightVisible: true,
        releasing: false,
        missing: null,
        ...overrides,
    }
}

/** Conta frases: segmentos terminados em . ! ou ? com conteúdo. */
function sentenceCount(text: string): number {
    return text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length
}

describe('currentStep', () => {
    const pinch = { shotControl: 'pinch', controls: null } as const
    const twoHand = { shotControl: 'twoHand', aiming: false, shotReady: false } as const

    it('fora da mira (não pronto) nenhuma etapa fica destacada', () => {
        expect(currentStep({ ...twoHand, ready: false, controls: controls() })).toBeNull()
        expect(currentStep({ ...pinch, ready: false, aiming: false, shotReady: false })).toBeNull()
    })

    it('pronto e sem armar: etapa 1 nos dois controles', () => {
        expect(currentStep({ ...twoHand, ready: true, controls: null })).toBe(1)
        expect(currentStep({ ...pinch, ready: true, aiming: false, shotReady: false })).toBe(1)
    })

    it('duas mãos: sem força é a etapa 1, com força e sem direção a 2, com as duas a 3', () => {
        expect(currentStep({ ...twoHand, ready: true, controls: controls({ power: 0 }) })).toBe(1)
        expect(currentStep({ ...twoHand, ready: true, controls: controls({ direction: null }) })).toBe(2)
        expect(currentStep({ ...twoHand, ready: true, controls: controls() })).toBe(3)
    })

    it('pinça: mirando é a etapa 2 e, com arrasto bom, a etapa 3', () => {
        expect(currentStep({ ...pinch, ready: true, aiming: true, shotReady: false })).toBe(2)
        expect(currentStep({ ...pinch, ready: true, aiming: true, shotReady: true })).toBe(3)
    })
})

describe('rulesText: cada modo e adversário traz vitória, derrota e empate em até 2 frases', () => {
    for (const entry of modes) {
        for (const opponent of ['target', 'bot'] as const) {
            it(`modo ${entry.id} contra ${opponent}`, () => {
                const mode = entry.create()
                const text = rulesText(mode, opponent).toLowerCase()
                expect(text).toMatch(/vit[óo]ria|vence/i)
                expect(text).toMatch(/derrota|perde/i)
                expect(text).toMatch(/empat/i)
                expect(sentenceCount(rulesText(mode, opponent))).toBeLessThanOrEqual(2)
            })
        }
    }
})

describe('guideHint', () => {
    const pinch = { shotControl: 'pinch', ready: true, controls: null } as const
    const twoHand = { ...pinch, shotControl: 'twoHand' } as const

    it('a pinça não mostra dica, nem sem a mão à vista', () => {
        expect(guideHint(pinch)).toBeNull()
    })

    it('duas mãos sem nenhuma mão à vista não mostra dica', () => {
        expect(guideHint(twoHand)).toBeNull()
        expect(
            guideHint({ ...twoHand, controls: controls({ leftVisible: false, rightVisible: false }) }),
        ).toBeNull()
    })

    it('duas mãos: diz o que faltou no joinha e qual mão saiu da câmera', () => {
        expect(guideHint({ ...twoHand, controls: controls({ missing: 'direction' }) })).toMatch(/indicador/i)
        expect(guideHint({ ...twoHand, controls: controls({ missing: 'power' }) })).toMatch(/mão esquerda/i)
        expect(guideHint({ ...twoHand, controls: controls({ leftVisible: false }) })).toMatch(/força ficou/i)
        expect(guideHint({ ...twoHand, controls: controls({ rightVisible: false }) })).toMatch(/direção ficou/i)
    })

    it('duas mãos fora da vez ou com tudo certo não geram dica', () => {
        expect(guideHint({ ...twoHand, ready: false })).toBeNull()
        expect(guideHint({ ...twoHand, controls: controls() })).toBeNull()
    })

    it('as dicas têm no máximo duas frases', () => {
        for (const missing of ['direction', 'power'] as const) {
            const hint = guideHint({ ...twoHand, controls: controls({ missing }) }) ?? ''
            expect(sentenceCount(hint)).toBeLessThanOrEqual(2)
        }
    })
})

describe('ShotGuide', () => {
    it('mostra as regras do modo e do adversário, as etapas e marca só a atual', () => {
        render(
            <ShotGuide
                mode={holeMode}
                opponent="bot"
                shotControl="twoHand"
                ready
                aiming={false}
                shotReady={false}
                controls={controls({ direction: null })}
            />,
        )
        expect(screen.getByTestId('guide-rules')).toHaveTextContent(/completar/i)
        const list = screen.getByRole('list', { name: /como jogar/i })
        const items = within(list).getAllByRole('listitem')
        expect(items).toHaveLength(STEPS.twoHand.length)
        expect(items.map((item) => item.getAttribute('aria-current'))).toEqual([null, 'step', null])
    })

    it('na pinça mostra as etapas da pinça com a primeira destacada quando pronto', () => {
        render(
            <ShotGuide
                mode={holeMode}
                opponent="target"
                shotControl="pinch"
                ready
                aiming={false}
                shotReady={false}
                controls={null}
            />,
        )
        const items = within(screen.getByRole('list', { name: /como jogar/i })).getAllByRole('listitem')
        expect(items[0]).toHaveTextContent(/feche a pinça/i)
        expect(items[0]).toHaveAttribute('aria-current', 'step')
    })

    it('a dica fica numa região aria-live e some quando não há o que corrigir', () => {
        const props = {
            mode: holeMode,
            opponent: 'target',
            shotControl: 'twoHand',
            ready: true,
            aiming: false,
            shotReady: false,
        } as const
        const { rerender } = render(<ShotGuide {...props} controls={controls({ missing: 'direction' })} />)
        const hint = screen.getByTestId('guide-hint')
        expect(hint).toHaveAttribute('aria-live', 'polite')
        expect(hint).toHaveTextContent(/indicador/i)
        rerender(<ShotGuide {...props} controls={controls()} />)
        expect(screen.getByTestId('guide-hint')).toBeEmptyDOMElement()
    })
})
