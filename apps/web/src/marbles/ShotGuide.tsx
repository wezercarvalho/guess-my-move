import { type Mode, type Opponent } from '@guess-my-move/marbles'

import { Steps } from '../design/index.js'
import { STEPS, currentStep, guideHint, rulesText } from './guideSteps.js'
import { type ShotControl, type TwoHandAimView } from './marblesController.js'

export interface ShotGuideProps {
    mode: Mode
    opponent: Opponent
    shotControl: ShotControl
    /** É a vez do jogador e a câmera está pronta. */
    ready: boolean
    /** Há mira da pinça em andamento. */
    aiming: boolean
    shotReady: boolean
    /** Força e direção das duas mãos. */
    controls: TwoHandAimView | null
}

/**
 * Como jogar: as regras do modo e do adversário (vitória, derrota e empate), as
 * etapas do gesto (a atual destacada por `aria-current`) e uma dica curta do que
 * corrigir. Nenhuma mensagem passa de duas frases.
 */
export function ShotGuide({
    mode,
    opponent,
    shotControl,
    ready,
    aiming,
    shotReady,
    controls,
}: ShotGuideProps) {
    const step = currentStep({ shotControl, ready, aiming, shotReady, controls })
    const hint = guideHint({ shotControl, ready, controls })
    return (
        <div className="shot-guide">
            <p className="guide-rules" data-testid="guide-rules">
                {rulesText(mode, opponent)}
            </p>
            <Steps label="Como jogar" items={STEPS[shotControl]} current={step} />
            <p className="guide-hint" data-testid="guide-hint" aria-live="polite">
                {hint}
            </p>
        </div>
    )
}
