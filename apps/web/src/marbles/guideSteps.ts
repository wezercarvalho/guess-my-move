import { DEFAULT_TWO_HAND, type Mode, type Opponent } from '@guess-my-move/marbles'

import { type ShotControl, type TwoHandAimView } from './marblesController.js'

/** Etapas do movimento em cada controle de tiro. */
export const STEPS: Record<ShotControl, readonly string[]> = {
    pinch: [
        'Feche a pinça: polegar e indicador juntos.',
        'Afaste a mão do alvo. A seta mostra o tiro.',
        'Abra os dedos para atirar.',
    ],
    twoHand: [
        'Suba ou desça a mão esquerda: a barra mostra a força.',
        'Aponte com o indicador da mão direita: a seta mostra a direção.',
        'Faça joinha 👍 para soltar, ou feche o punho e faça joinha: o estalo solta na hora.',
    ],
}

export interface StepInput {
    shotControl: ShotControl
    /** `true` quando é a vez do jogador e a câmera está pronta para mirar. */
    ready: boolean
    /** `true` enquanto o jogador está mirando com a pinça (há mira em andamento). */
    aiming: boolean
    /** Pinça: o arrasto já vale um tiro (próxima ação: abrir os dedos). */
    shotReady: boolean
    /** Duas mãos: força e direção lidas agora. */
    controls: TwoHandAimView | null
}

/** Etapa (1 a 3) em que o jogador está, ou `null` fora da mira. */
export function currentStep({ shotControl, ready, aiming, shotReady, controls }: StepInput): 1 | 2 | 3 | null {
    if (shotControl === 'twoHand') {
        if (!ready) return null
        if (!controls || controls.power < DEFAULT_TWO_HAND.minPower) return 1
        return controls.direction ? 3 : 2
    }
    if (!aiming) return ready ? 1 : null
    return shotReady ? 3 : 2
}

/** Regras curtas do modo para o adversário escolhido (no máximo 2 frases). */
export function rulesText(mode: Mode, opponent: Opponent): string {
    if (!mode.rules) return mode.helpText
    return mode.rules[opponent === 'remote' ? 'bot' : opponent]
}

export interface HintInput {
    shotControl: ShotControl
    /** `true` quando é a vez do jogador e a câmera está pronta. */
    ready: boolean
    controls: TwoHandAimView | null
}

/** Dica curta do que corrigir agora, ou `null` quando não há o que dizer (a pinça não tem dicas). */
export function guideHint({ shotControl, ready, controls }: HintInput): string | null {
    return shotControl === 'twoHand' ? twoHandHint(ready, controls) : null
}

function twoHandHint(ready: boolean, controls: TwoHandAimView | null): string | null {
    if (!ready || !controls) return null
    if (!controls.leftVisible && !controls.rightVisible) return null
    if (controls.missing === 'direction') return 'Aponte com o indicador da mão direita antes do joinha.'
    if (controls.missing === 'power') return 'Levante a mão esquerda para dar força antes do joinha.'
    if (!controls.leftVisible) return 'A mão esquerda saiu da câmera: a força ficou no último valor.'
    if (!controls.rightVisible) return 'A mão direita saiu da câmera: a direção ficou na última.'
    return null
}
