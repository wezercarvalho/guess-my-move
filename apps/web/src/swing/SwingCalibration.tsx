import { type ReactNode } from 'react'
import { type PreparationStep } from '@guess-my-move/swing'

import { Button, Panel, SegmentedControl } from '../design/index.js'
import { calibrationPhase } from './guide.js'
import { type SwingGameView } from './useSwingGame.js'

const PHASES = [
    ['face', 'Rosto'],
    ['hands', 'Mãos'],
    ['confirmation', 'Pronto'],
] as const

const INSTRUCTIONS: Record<PreparationStep, string> = {
    face: 'Olhe para o centro',
    left: 'Vire a cabeça para a esquerda',
    right: 'Vire a cabeça para a direita',
    up: 'Incline a cabeça para cima',
    down: 'Incline a cabeça para baixo',
    center: 'Volte ao centro',
    hands: 'Mostre as duas palmas abertas',
    confirm: 'Jogar com teclado',
    ready: 'Controles prontos',
}

const DIRECTIONS: Partial<Record<PreparationStep, string>> = {
    left: '←',
    right: '→',
    up: '↑',
    down: '↓',
    center: '◎',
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
    preparing,
    cameraPanel,
    cameraActive,
    choosing,
    returning,
    onChoose,
    onKeyboard,
    onEnter,
}: {
    game: SwingGameView
    preparing: boolean
    cameraPanel: ReactNode
    cameraActive: boolean
    choosing: boolean
    returning: boolean
    onChoose: () => void
    onKeyboard: () => void
    onEnter: () => void
}) {
    const { mode, handCount, step, progress, message, issue } = game.preparation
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
            ? 'Pode baixar as mãos e tocar no botão. Depois, volte a mostrá-las à câmera.'
            : failure ||
              (loading
                  ? 'Carregando reconhecimento…'
                  : issue ||
                    (step === 'face' || step === 'hands'
                        ? message
                        : 'Mantenha a posição até avançar.'))
    const direction = DIRECTIONS[step]
    const { left, right } = game.preparation.palms
    const visibleHands =
        handCount === 1
            ? [{ label: 'Mão', recognized: left || right }]
            : [
                  { label: 'Mão esquerda', recognized: left },
                  { label: 'Mão direita', recognized: right },
              ]

    return (
        <>
            {preparing && choosing && (
                <Panel raised aria-label="Preparação dos controles">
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
                </Panel>
            )}
            {preparing && !choosing && (
                <section
                    aria-label="Preparação dos controles"
                    className="swing-calibration-card"
                >
                    {!keyboard && cameraActive && (
                        <ol
                            className="swing-calibration-steps"
                            aria-label="Etapas de calibragem"
                        >
                            {PHASES.map(([value, label], index) => (
                                <li
                                    key={value}
                                    aria-current={
                                        value === phase ? 'step' : undefined
                                    }
                                    data-complete={index < phaseIndex}
                                >
                                    {label}
                                </li>
                            ))}
                        </ol>
                    )}
                    <div className="swing-calibration-copy" role="status">
                        {cameraActive &&
                            direction &&
                            !issue &&
                            !loading &&
                            !failure && (
                                <span
                                    className="swing-calibration-direction"
                                    aria-hidden="true"
                                >
                                    {direction}
                                </span>
                            )}
                        <h2 id="swing-surface-title">
                            {cameraActive &&
                            phase === 'face' &&
                            issue &&
                            !loading &&
                            !failure
                                ? 'Reposicione-se na câmera'
                                : title}
                        </h2>
                        <p className="swing-calibration-description">
                            {detail}
                        </p>
                    </div>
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
                </section>
            )}
            {cameraPanel}
            {preparing && !choosing && (
                <div className="swing-calibration-controls">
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
                                            data-recognized={
                                                game.faceVisible && !issue
                                            }
                                        >
                                            {game.faceVisible && !issue
                                                ? 'Reconhecido'
                                                : 'Aguardando rosto no quadro'}
                                        </strong>
                                    </p>
                                ) : (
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
                                                            recognized && !issue
                                                        }
                                                    >
                                                        {recognized && !issue
                                                            ? 'Palma reconhecida'
                                                            : 'Mostre a palma inteira'}
                                                    </strong>
                                                </p>
                                            ),
                                        )}
                                    </div>
                                )}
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
                    <div className="swing-calibration-actions">
                        <span className="swing-calibration-current">
                            {keyboard
                                ? 'Teclado'
                                : handCount === 2
                                  ? 'Rosto e duas mãos'
                                  : 'Rosto e uma mão'}
                        </span>
                        {!keyboard && (
                            <Button variant="text" onClick={onKeyboard}>
                                Usar teclado
                            </Button>
                        )}
                        <Button variant="text" onClick={onChoose}>
                            Trocar controle
                        </Button>
                    </div>
                </div>
            )}
        </>
    )
}
