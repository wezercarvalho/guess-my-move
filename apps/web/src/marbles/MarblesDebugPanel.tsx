import { type HandSide, type ReleaseTrigger } from '@guess-my-move/marbles'
import { Fragment } from 'react'

import {
    type DebugHand,
    type MarblesDebug,
    type ShotControl,
    type TwoHandAimView,
} from './marblesController.js'

const DASH = '—'

const yesNo = (value: boolean) => (value ? 'sim' : 'não')
const millis = (value: number | null) => (value === null ? DASH : `${Math.round(value)} ms`)

const SIDE_LABEL: Record<HandSide, string> = { left: 'Mão esquerda (força)', right: 'Mão direita (direção)' }

const TRIGGER_LABEL: Record<ReleaseTrigger, string> = { thumb: 'joinha', snap: 'estalo (punho → joinha)' }

/** Como uma mão foi lida: rótulo bruto do MediaPipe e gesto com a pontuação. */
function handText(hand: DebugHand | undefined): string {
    if (!hand) return 'não vista'
    const gesture = hand.gesture ? `${hand.gesture.name} (${Math.round(hand.gesture.score * 100)}%)` : 'sem gesto'
    return `vista · MediaPipe ${hand.label ?? '?'} · ${gesture}`
}

/** Ângulo da seta em graus, 0° para a direita e 90° para cima, como o jogador vê. */
function degrees(direction: TwoHandAimView['direction']): string {
    if (!direction) return DASH
    const angle = Math.round((Math.atan2(-direction.y, direction.x) * 180) / Math.PI)
    return `${angle}°`
}

/**
 * Painel de depuração das bolinhas: o que o detector está lendo, para calibrar
 * a pinça e as duas mãos. Apenas números locais; nada é enviado nem gravado.
 */
export function MarblesDebugPanel({
    debug,
    shotControl = 'pinch',
    controls = null,
}: {
    debug: MarblesDebug
    shotControl?: ShotControl
    controls?: TwoHandAimView | null
}) {
    const { hands, lastTrigger } = debug.twoHand
    return (
        <section aria-labelledby="marbles-debug-heading" className="debug-panel">
            <h2 id="marbles-debug-heading">Depuração</h2>
            <dl className="debug-grid">
                <dt>Delegate</dt>
                <dd>{debug.delegate ?? DASH}</dd>
                <dt>Razão da pinça</dt>
                <dd>
                    {debug.ratio === null
                        ? DASH
                        : debug.ratio.toLocaleString('pt-BR', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                          })}
                </dd>
                <dt>Pinça fechada</dt>
                <dd>{yesNo(debug.pinchClosed)}</dd>
                <dt>Mão visível</dt>
                <dd>{yesNo(debug.handVisible)}</dd>
                <dt>Quadros processados</dt>
                <dd>{debug.frames}</dd>
                <dt>Quadros novos da câmera/s</dt>
                <dd>
                    {debug.cameraFps === null
                        ? DASH
                        : debug.cameraFps.toLocaleString('pt-BR', {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 1,
                          })}
                </dd>
                <dt>Latência mediana</dt>
                <dd>{millis(debug.medianMs)}</dd>
                <dt>Latência p95</dt>
                <dd>{millis(debug.p95Ms)}</dd>
                {shotControl === 'twoHand' && (
                    <>
                        {(['left', 'right'] as const).map((side) => (
                            <Fragment key={side}>
                                <dt>{SIDE_LABEL[side]}</dt>
                                <dd data-testid={`debug-hand-${side}`}>
                                    {handText(hands.find((hand) => hand.side === side))}
                                </dd>
                            </Fragment>
                        ))}
                        <dt>Mãos sem lateralidade</dt>
                        <dd>{hands.filter((hand) => hand.side === null).length}</dd>
                        <dt>Força</dt>
                        <dd>{controls ? `${Math.round(controls.power * 100)}%` : DASH}</dd>
                        <dt>Direção</dt>
                        <dd>{degrees(controls?.direction ?? null)}</dd>
                        <dt>Último tiro solto por</dt>
                        <dd data-testid="debug-last-trigger">
                            {lastTrigger === null ? DASH : TRIGGER_LABEL[lastTrigger]}
                        </dd>
                    </>
                )}
            </dl>
        </section>
    )
}
