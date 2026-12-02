import { type PreparationStep } from '@guess-my-move/swing'

import { Button, Panel, SegmentedControl } from '../design/index.js'
import { calibrationPhase } from './guide.js'
import { type SwingGameView } from './useSwingGame.js'

const PHASES = [
    ['face', 'Rosto'],
    ['hands', 'Mãos'],
    ['confirmation', 'Confirmação'],
] as const

const INSTRUCTIONS: Record<PreparationStep, string> = {
    face: 'Olhe para o centro',
    left: 'Vire a cabeça para a esquerda',
    right: 'Vire a cabeça para a direita',
    up: 'Incline a cabeça para cima',
    down: 'Incline a cabeça para baixo',
    center: 'Volte ao centro',
    hands: 'Mostre as duas palmas abertas',
    confirm: 'Faça um positivo',
    release: 'Abra a palma para concluir',
    ready: 'Controles prontos',
}

const OPTIONS = [
    {
        value: 'two',
        label: 'Rosto e duas mãos',
        description:
            'Mova a cabeça para olhar. Cada mão controla a teia do seu lado.',
    },
    {
        value: 'one',
        label: 'Rosto e uma mão',
        description: 'Use qualquer mão para lançar e soltar a teia.',
    },
    {
        value: 'keyboard',
        label: 'Somente teclado',
        description: 'Use as teclas para jogar sem câmera.',
    },
] as const

export function SwingCalibration({
    game,
    cameraActive,
    choosing,
    returning,
    onChoose,
    onKeyboard,
    onEnter,
}: {
    game: SwingGameView
    cameraActive: boolean
    choosing: boolean
    returning: boolean
    onChoose: () => void
    onKeyboard: () => void
    onEnter: () => void
}) {
    const { mode, handCount, step, progress, message } = game.preparation
    const phase = calibrationPhase(step)
    const keyboard = mode === 'keyboard'
    const complete = !keyboard && step === 'ready'
    const loading =
        game.trackerStatus === 'loading' || game.faceTrackerStatus === 'loading'
    const failure = game.trackerFailure || game.faceTrackerFailure
    const phaseIndex = PHASES.findIndex(([value]) => value === phase)
    const title = keyboard
        ? 'Jogar com teclado'
        : !cameraActive
          ? 'Prepare os controles'
          : step === 'hands' && handCount === 1
            ? 'Mostre uma palma aberta'
            : INSTRUCTIONS[step]
    const detail = keyboard
        ? 'Use Z e X para lançar as teias e as setas para olhar.'
        : !cameraActive
          ? 'Ative a câmera para calibrar o rosto e as mãos.'
          : complete
            ? 'Entre na cidade quando estiver pronto.'
            : failure || (loading ? 'Carregando reconhecimento…' : message)
    const visibleHands =
        handCount === 1
            ? [
                  {
                      label: 'Mão',
                      recognized: game.handDebug.some((hand) => hand.openPalm),
                  },
              ]
            : [
                  {
                      label: 'Mão esquerda',
                      recognized: game.handDebug.some(
                          (hand) => hand.side === 'esq.' && hand.openPalm,
                      ),
                  },
                  {
                      label: 'Mão direita',
                      recognized: game.handDebug.some(
                          (hand) => hand.side === 'dir.' && hand.openPalm,
                      ),
                  },
              ]

    return (
        <Panel
            raised
            aria-label="Preparação dos controles"
            className="swing-calibration-card"
        >
            {choosing ? (
                <>
                    <h2 id="swing-surface-title">Escolha como jogar</h2>
                    <SegmentedControl
                        legend="Controles"
                        hideLegend
                        name="swing-control-mode"
                        value={
                            keyboard
                                ? 'keyboard'
                                : handCount === 1
                                  ? 'one'
                                  : 'two'
                        }
                        options={OPTIONS}
                        onChange={(option) => {
                            if (option === 'keyboard') onKeyboard()
                            else {
                                game.setControlMode('face')
                                game.setPreparationHands(
                                    option === 'one' ? 1 : 2,
                                )
                            }
                        }}
                    />
                    <Button variant="text" onClick={onChoose}>
                        Continuar
                    </Button>
                </>
            ) : (
                <>
                    {!keyboard && (
                        <ol
                            className="swing-calibration-steps"
                            aria-label="Etapas de calibragem"
                        >
                            {PHASES.map(([value, label], index) => (
                                <li
                                    key={value}
                                    aria-current={
                                        !complete && value === phase
                                            ? 'step'
                                            : undefined
                                    }
                                    data-complete={
                                        complete || index < phaseIndex
                                    }
                                >
                                    {label}
                                </li>
                            ))}
                        </ol>
                    )}
                    <div className="swing-calibration-copy">
                        <h2 id="swing-surface-title">{title}</h2>
                        <p
                            className="swing-calibration-description"
                            aria-live="polite"
                        >
                            {detail}
                        </p>
                    </div>
                    {cameraActive &&
                        !complete &&
                        !keyboard &&
                        !loading &&
                        !failure && (
                            <>
                                {phase === 'face' ? (
                                    <p className="swing-calibration-reading">
                                        Rosto{' '}
                                        <strong
                                            data-recognized={game.faceVisible}
                                        >
                                            {game.faceVisible
                                                ? 'Reconhecido'
                                                : 'Aguardando rosto no quadro'}
                                        </strong>
                                    </p>
                                ) : phase === 'hands' ? (
                                    <div className="swing-calibration-readings">
                                        {visibleHands.map(
                                            ({ label, recognized }) => (
                                                <p
                                                    key={label}
                                                    className="swing-calibration-reading"
                                                >
                                                    {label}{' '}
                                                    <strong
                                                        data-recognized={
                                                            recognized
                                                        }
                                                    >
                                                        {recognized
                                                            ? 'Palma reconhecida'
                                                            : 'Mostre a palma inteira'}
                                                    </strong>
                                                </p>
                                            ),
                                        )}
                                    </div>
                                ) : null}
                                <progress
                                    aria-label="Progresso da etapa"
                                    max={1}
                                    value={progress}
                                />
                            </>
                        )}
                    {failure && !keyboard && cameraActive && (
                        <Button
                            variant="secondary"
                            onClick={game.retryTrackers}
                        >
                            Tentar reconhecimento novamente
                        </Button>
                    )}
                    {(complete || keyboard) && (
                        <Button
                            onClick={onEnter}
                            disabled={game.phase !== 'playing'}
                        >
                            {keyboard
                                ? 'Iniciar com teclado'
                                : returning
                                  ? 'Voltar ao jogo'
                                  : 'Entrar na cidade'}
                        </Button>
                    )}
                    <p className="swing-calibration-current">
                        {keyboard
                            ? 'Teclado'
                            : handCount === 2
                              ? 'Rosto e duas mãos'
                              : 'Rosto e uma mão'}
                    </p>
                    <div className="swing-calibration-actions">
                        {!keyboard && (
                            <Button variant="text" onClick={onKeyboard}>
                                Usar teclado
                            </Button>
                        )}
                        <Button variant="text" onClick={onChoose}>
                            Trocar controle
                        </Button>
                    </div>
                </>
            )}
        </Panel>
    )
}
