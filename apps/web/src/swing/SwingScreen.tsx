import { PreparationOverlay } from './PreparationOverlay.js'
import { HEAD_LOOK_SENSITIVITY } from '@guess-my-move/swing'
import { type SwingOnlineBridge } from './multiplayerClient.js'
import { TrainingPanel } from './TrainingPanel.js'
import { TRAINING_MAP } from './training.js'
import { useEffect, useRef } from 'react'

import { CameraPanel } from '../camera/CameraPanel.js'
import { type GetUserMedia } from '../camera/cameraService.js'
import { useCamera } from '../camera/useCamera.js'
import {
    Button,
    DrawerPanel,
    Eyebrow,
    Panel,
    SegmentedControl,
    Steps,
    useDrawer,
} from '../design/index.js'
import { HandOverlay } from '../round/HandOverlay.js'
import { PrivacyNotice } from '../shared/PrivacyNotice.js'
import { DEFAULT_CITY_MAP, type CityMap } from './cityCatalog.js'
import {
    HEAD_IDLE_HINT,
    KEYS,
    STEPS,
    currentStep,
    gripStatusLine,
    guideHint,
    headStatusLine,
    statusLine,
} from './guide.js'
import { type FeedbackInput } from './feedback.js'
import { SwingDebugPanel } from './SwingDebugPanel.js'
import { SwingFeedback } from './SwingFeedback.js'
import {
    type SwingDeps,
    type SwingGameView,
    useSwingGame,
} from './useSwingGame.js'

export interface SwingScreenProps {
    onPrepared?: (ready: boolean) => void
    preparationRound?: number
    online?: SwingOnlineBridge
    /** Mapa validado pelo catálogo. O default preserva usos/testes anteriores do Midtown. */
    map?: CityMap
    onChangeMap?: () => void
    /** `getUserMedia` injetável para teste (o navegador resolve por padrão). */
    cameraGetUserMedia?: GetUserMedia | null
    deps?: SwingDeps
}

/** Uma linha de status: o que fazer agora. Os detalhes ficam no guia ("Como jogar"). */
function statusText(game: SwingGameView): string {
    if (game.phase === 'loading') return 'Carregando a cidade…'
    if (game.phase === 'error') return 'Não foi possível jogar.'
    if (!game.preparation.ready)
        return 'Prepare os controles no centro da cidade.'
    if (game.hud.gripped)
        return gripStatusLine(
            game.lookMode === 'face' && game.faceVisible
                ? game.headClimb
                : null,
        )
    return statusLine(game.cue)
}

const SIDE_NAMES = { '-1': 'esquerda', '0': 'centro', '1': 'direita' } as const

/** Opções do seletor "Direção do olhar": padrão Rosto. */
const LOOK_MODE_OPTIONS = [
    { value: 'face', label: 'Rosto' },
    { value: 'auto', label: 'Automática' },
] as const

const CONTROL_OPTIONS = [
    {
        value: 'face',
        label: 'Rosto e mãos',
        description: 'Mova a cabeça para olhar e use gestos para lançar teias.',
    },
    {
        value: 'hands',
        label: 'Mãos e olhar automático',
        description:
            'Use gestos para lançar teias enquanto o jogo ajusta o olhar.',
    },
    {
        value: 'keyboard',
        label: 'Somente teclado',
        description: 'Use as teclas para se mover e lançar teias.',
    },
] as const

const HAND_OPTIONS = [
    {
        value: '2',
        label: 'Duas mãos',
        description: 'Use cada mão para controlar a teia do seu lado.',
    },
    {
        value: '1',
        label: 'Uma mão',
        description: 'Use qualquer mão para lançar e soltar a teia.',
    },
] as const

/** Mãos com teia presa, para o medidor da tela. */
function webLabel(sides: readonly (-1 | 0 | 1)[]): string {
    if (sides.length === 0) return 'solta'
    if (sides.includes(-1) && sides.includes(1)) return 'as duas'
    return sides.map((side) => SIDE_NAMES[`${side}`]).join(' e ')
}

/**
 * Tela do Arranha-Teia: cidade em primeira pessoa, medidores de velocidade e altura, câmera
 * pequena com o esqueleto da mão e o guia. Todo o processamento é local; nenhuma imagem
 * sai do navegador.
 */
export function SwingScreen({
    online,
    onPrepared,
    preparationRound,
    map = DEFAULT_CITY_MAP,
    onChangeMap,
    cameraGetUserMedia,
    deps,
}: SwingScreenProps) {
    const camera = useCamera(
        cameraGetUserMedia === undefined
            ? {}
            : { getUserMedia: cameraGetUserMedia },
    )
    const videoRef = useRef<HTMLVideoElement | null>(null)
    const overlayRef = useRef<HTMLCanvasElement | null>(null)
    const sceneRef = useRef<HTMLCanvasElement | null>(null)
    const effectsRef = useRef<HTMLCanvasElement | null>(null)
    const stageRef = useRef<HTMLDivElement | null>(null)
    const debugDrawer = useDrawer()
    const game = useSwingGame({
        map,
        ...(online ? { online } : {}),
        cameraActive: camera.isActive,
        videoRef,
        overlayRef,
        sceneRef,
        effectsRef,
        ...(deps === undefined ? {} : { deps }),
    })
    const { recalibrate } = game
    const { stream, stop: stopCamera } = camera
    useEffect(() => {
        onPrepared?.(game.preparation.ready)
    }, [onPrepared, game.preparation.ready])
    const previousPreparationRound = useRef(preparationRound)
    useEffect(() => {
        if (previousPreparationRound.current !== preparationRound) {
            previousPreparationRound.current = preparationRound
            recalibrate()
        }
    }, [preparationRound, recalibrate])
    useEffect(() => {
        if (!stream) return
        const tracks = stream.getVideoTracks()
        const ended = () => stopCamera()
        for (const track of tracks) track.addEventListener?.('ended', ended)
        return () => {
            for (const track of tracks)
                track.removeEventListener?.('ended', ended)
        }
    }, [stream, stopCamera])
    const { resize } = game

    useEffect(() => {
        const stage = stageRef.current
        if (!stage || typeof ResizeObserver === 'undefined') return
        const observer = new ResizeObserver(() => {
            resize(stage.clientWidth, stage.clientHeight)
        })
        observer.observe(stage)
        resize(stage.clientWidth, stage.clientHeight)
        return () => {
            observer.disconnect()
        }
    }, [resize])

    const hint = guideHint({
        cameraActive: camera.isActive,
        trackerStatus: game.trackerStatus,
        handVisible: game.handVisible,
        gestureHeld: game.gestureHeld,
        gripped: game.hud.gripped,
        lastThrow: game.lastThrow,
        cue: game.cue,
    })

    const headStatus = headStatusLine({
        cameraActive: camera.isActive,
        faceTrackerStatus: game.faceTrackerStatus,
        faceVisible: game.faceVisible,
        calibrated: game.headDebug.calibrated,
        lockMode: game.headLock.mode,
        turn: game.headTurn,
    })

    const feedbackInput: FeedbackInput = {
        phase: game.phase,
        cameraActive: camera.isActive,
        lookMode: game.lookMode,
        faceTrackerStatus: game.faceTrackerStatus,
        faceVisible: game.faceVisible,
        lockMode: game.headLock.mode,
        gripped: game.hud.gripped,
        headClimb: game.headClimb,
        cue: game.cue,
        webSides: game.hud.webSides,
    }

    return (
        <div className="swing-screen">
            <header
                className="swing-header"
                data-ready={game.preparation.ready}
            >
                <div className="swing-header__title">
                    <h1>Teia Urbana</h1>
                    <p className="swing-lead">
                        {map.name} · {map.region}
                    </p>
                </div>
                <div className="swing-header__actions">
                    <p className="swing-header__stats">
                        <span
                            className="swing-counter"
                            data-testid="web-counter"
                        >
                            Teias: {game.hud.webs}
                        </span>
                        <span className="swing-distance" data-testid="distance">
                            Distância: {game.hud.distance} m
                        </span>
                    </p>
                    {!online ? (
                        <Button
                            variant="secondary"
                            className="swing-restart"
                            onClick={game.restart}
                            disabled={game.phase !== 'playing'}
                        >
                            Reiniciar passeio
                        </Button>
                    ) : null}
                    {onChangeMap ? (
                        <Button variant="text" onClick={onChangeMap}>
                            Trocar mapa
                        </Button>
                    ) : null}
                </div>
            </header>

            <div className="swing-layout" data-ready={game.preparation.ready}>
                <Panel aria-label="Cidade" className="swing-stage-panel">
                    <div
                        ref={stageRef}
                        className="swing-stage"
                        data-preparing={!game.preparation.ready}
                        data-cue={game.cue}
                        data-testid="swing-stage"
                    >
                        <canvas
                            ref={sceneRef}
                            tabIndex={0}
                            className="swing-scene"
                            role="img"
                            aria-label={`Vista em primeira pessoa de ${map.name}`}
                        />
                        {game.eye.target && (
                            <div
                                className="swing-eye-calibration"
                                aria-label="Calibragem ocular"
                            >
                                <p data-eye-exclude>
                                    Olhe para o ponto sem mover a cabeça.{' '}
                                    {game.eye.phase === 'validating'
                                        ? 'Conferindo'
                                        : 'Calibrando'}{' '}
                                    · {game.eye.index + 1}/
                                    {game.eye.phase === 'validating' ? 4 : 9}
                                </p>
                                <span
                                    className="swing-eye-target"
                                    style={{
                                        left: `${game.eye.target.x * 100}%`,
                                        top: `${game.eye.target.y * 100}%`,
                                    }}
                                    aria-label="Alvo do olhar"
                                >
                                    ●
                                </span>
                                <progress
                                    data-eye-exclude
                                    aria-label="Captura do alvo ocular"
                                    max={1}
                                    value={game.eye.progress}
                                />
                            </div>
                        )}
                        <canvas
                            ref={effectsRef}
                            className="swing-effects"
                            aria-hidden="true"
                        />
                        <dl className="swing-hud" data-testid="swing-hud">
                            <div>
                                <dt>Velocidade</dt>
                                <dd data-testid="hud-speed">
                                    {game.hud.speedKmh} km/h
                                </dd>
                            </div>
                            <div>
                                <dt>Altura</dt>
                                <dd data-testid="hud-altitude">
                                    {game.hud.altitude} m
                                </dd>
                            </div>
                            <div>
                                <dt>Teia</dt>
                                <dd data-testid="hud-web">
                                    {game.hud.gripped
                                        ? 'Agarrado'
                                        : webLabel(game.hud.webSides)}
                                </dd>
                            </div>
                        </dl>
                        {game.preparation.ready && (
                            <SwingFeedback input={feedbackInput} />
                        )}
                        {!game.preparation.ready &&
                            game.preparation.mode !== 'keyboard' && (
                                <span
                                    className="swing-calibration-center"
                                    aria-hidden="true"
                                >
                                    +
                                </span>
                            )}
                    </div>
                    <div className="swing-stage-footer">
                        <p className="swing-credit" data-testid="map-credit">
                            {game.attribution.includes('OpenStreetMap') ? (
                                <a href="swing/LICENSE.txt">
                                    {game.attribution}
                                </a>
                            ) : (
                                game.attribution
                            )}
                        </p>
                    </div>
                </Panel>

                <div className="swing-side">
                    <div
                        className="swing-preparation-surface"
                        data-ready={game.preparation.ready}
                    >
                        <Panel
                            raised
                            aria-label="Preparação dos controles"
                            className="swing-preparation"
                            hidden={game.preparation.ready}
                        >
                            <h2>Preparar para jogar</h2>
                            {game.preparation.mode !== 'keyboard' && (
                                <SegmentedControl
                                    legend="Mãos para jogar"
                                    name="swing-preparation-hands"
                                    value={
                                        game.preparation.handCount === 2
                                            ? '2'
                                            : '1'
                                    }
                                    options={HAND_OPTIONS}
                                    onChange={(count) =>
                                        game.setPreparationHands(
                                            count === '2' ? 2 : 1,
                                        )
                                    }
                                />
                            )}
                            <details className="swing-control-details">
                                <summary>
                                    <span>Tipo de controle</span>
                                    <small>
                                        {
                                            CONTROL_OPTIONS.find(
                                                ({ value }) =>
                                                    value ===
                                                    game.preparation.mode,
                                            )?.label
                                        }
                                    </small>
                                </summary>
                                <SegmentedControl
                                    legend="Controles"
                                    name="swing-control-mode"
                                    hideLegend
                                    value={game.preparation.mode}
                                    options={CONTROL_OPTIONS}
                                    onChange={(mode) => {
                                        game.setControlMode(mode)
                                        if (mode === 'keyboard') camera.stop()
                                    }}
                                />
                            </details>
                        </Panel>
                        {!game.preparation.ready && (
                            <div className="swing-calibration-cue">
                                <p
                                    className="swing-preparation-instruction"
                                    aria-live="polite"
                                >
                                    {game.trackerFailure ||
                                        game.faceTrackerFailure ||
                                        (game.trackerStatus === 'loading' ||
                                        game.faceTrackerStatus === 'loading'
                                            ? 'Carregando reconhecimento…'
                                            : game.preparation.mode !==
                                                    'keyboard' &&
                                                !camera.isActive
                                              ? 'Ative a câmera para preparar os gestos.'
                                              : game.preparation.message)}
                                </p>
                                {!game.preparation.ready && (
                                    <progress
                                        aria-label="Progresso da etapa"
                                        max={1}
                                        value={game.preparation.progress}
                                    />
                                )}
                                {game.preparation.mode === 'keyboard' &&
                                    !game.preparation.ready && (
                                        <Button
                                            disabled={game.phase !== 'playing'}
                                            onClick={() => {
                                                game.confirmPreparation()
                                                sceneRef.current?.focus()
                                            }}
                                        >
                                            Iniciar com teclado
                                        </Button>
                                    )}
                                {(game.trackerFailure ||
                                    game.faceTrackerFailure) && (
                                    <>
                                        <Button onClick={game.retryTrackers}>
                                            Tentar detectores novamente
                                        </Button>
                                    </>
                                )}
                            </div>
                        )}
                        <div
                            hidden={
                                game.preparation.mode === 'keyboard' ||
                                undefined
                            }
                        >
                            <CameraPanel
                                camera={camera}
                                videoRef={videoRef}
                                hideInactivePreview
                                collapsiblePreview={game.preparation.ready}
                                footer={<PrivacyNotice />}
                                overlay={
                                    <>
                                        <HandOverlay canvasRef={overlayRef} />
                                        {camera.isActive &&
                                            !game.preparation.ready && (
                                                <PreparationOverlay
                                                    handCount={
                                                        game.preparation
                                                            .handCount
                                                    }
                                                    showFace={
                                                        game.preparation
                                                            .mode === 'face'
                                                    }
                                                    videoRef={videoRef}
                                                />
                                            )}
                                    </>
                                }
                            />
                        </div>
                    </div>

                    <Button variant="secondary" onClick={game.recalibrate}>
                        Recalibrar controles
                    </Button>
                    <Panel
                        raised
                        aria-label="Assistência ocular experimental"
                        className="swing-preparation"
                    >
                        <label>
                            <span>
                                <input
                                    type="checkbox"
                                    checked={game.eye.phase !== 'off'}
                                    disabled
                                />{' '}
                                Controle ocular — alpha experimental
                            </span>
                        </label>
                        <p>
                            Experimento adiado. Nesta rodada, calibre e jogue
                            com a cabeça e as mãos; o controle ocular está
                            indisponível.
                        </p>
                        {game.eye.phase !== 'off' && (
                            <>
                                <p aria-live="polite">
                                    {game.eye.phase === 'failed'
                                        ? 'A calibração ocular não ficou confiável. Repita ou use somente a cabeça.'
                                        : game.eye.phase === 'ready'
                                          ? game.eye.usable
                                              ? 'Assistência ocular calibrada.'
                                              : 'Olhos sem leitura estável. Usando somente a cabeça.'
                                          : 'Olhe para cada alvo no cenário. Durante a calibração ocular, seus comandos ficam suspensos; você pode pular a qualquer momento.'}
                                </p>
                                <Button
                                    variant="secondary"
                                    onClick={game.recalibrateEyes}
                                >
                                    Recalibrar olhos
                                </Button>
                                <Button
                                    variant="text"
                                    onClick={() =>
                                        game.setExperimentalEyeTracking(false)
                                    }
                                >
                                    Pular / desligar olhos
                                </Button>
                            </>
                        )}
                    </Panel>
                    {camera.isActive && (
                        <Panel
                            raised
                            aria-label="Direção do olhar"
                            className="swing-head"
                        >
                            <div className="swing-head__controls">
                                <SegmentedControl
                                    legend="Direção do olhar"
                                    name="swing-look-mode"
                                    value={game.lookMode}
                                    options={LOOK_MODE_OPTIONS}
                                    onChange={game.setLookMode}
                                />
                                {game.lookMode === 'face' ? (
                                    <Button
                                        variant="secondary"
                                        onClick={game.recenterHead}
                                        title="Nivelar a câmera ao horizonte e refazer o neutro do rosto"
                                        disabled={
                                            game.faceTrackerStatus !==
                                                'ready' || !game.faceVisible
                                        }
                                    >
                                        Centralizar
                                    </Button>
                                ) : null}
                            </div>
                            {game.lookMode === 'face' ? (
                                <div className="swing-head__sensitivity">
                                    <div className="swing-head__sensitivity-label">
                                        <label htmlFor="swing-face-sensitivity">
                                            Sensibilidade do rosto
                                        </label>
                                        <output htmlFor="swing-face-sensitivity">
                                            {game.faceSensitivity.toLocaleString(
                                                'pt-BR',
                                                {
                                                    minimumFractionDigits: 1,
                                                    maximumFractionDigits: 1,
                                                },
                                            )}
                                            ×
                                        </output>
                                    </div>
                                    <input
                                        id="swing-face-sensitivity"
                                        type="range"
                                        min={HEAD_LOOK_SENSITIVITY.min}
                                        max={HEAD_LOOK_SENSITIVITY.max}
                                        step={HEAD_LOOK_SENSITIVITY.step}
                                        value={game.faceSensitivity}
                                        aria-valuetext={`${game.faceSensitivity.toLocaleString('pt-BR')} vezes`}
                                        aria-describedby="swing-face-sensitivity-hint"
                                        onChange={(event) =>
                                            game.setFaceSensitivity(
                                                Number(
                                                    event.currentTarget.value,
                                                ),
                                            )
                                        }
                                    />
                                    <p
                                        id="swing-face-sensitivity-hint"
                                        className="round-status"
                                    >
                                        Maior sensibilidade: pequenos movimentos
                                        giram mais a câmera. Menor: movimentos
                                        mais suaves. Também ajusta a velocidade
                                        do giro contínuo.
                                    </p>
                                </div>
                            ) : null}
                            {game.lookMode === 'face' ? (
                                <p
                                    aria-live="polite"
                                    className="round-status"
                                    data-testid="head-status"
                                >
                                    {headStatus || HEAD_IDLE_HINT}
                                </p>
                            ) : (
                                <p
                                    className="round-status"
                                    data-testid="head-status"
                                >
                                    Câmera automática. As setas ajustam o olhar.
                                </p>
                            )}
                        </Panel>
                    )}
                    {!online && map.id === TRAINING_MAP.id ? (
                        <TrainingPanel progress={game.training} />
                    ) : null}
                    <Panel raised aria-label="Passeio" className="swing-guide">
                        <p
                            aria-live="polite"
                            className="round-status"
                            data-testid="game-status"
                        >
                            {statusText(game)}
                        </p>
                        {game.phase === 'error' && (
                            <p className="round-error" role="alert">
                                Motivo: {game.failure}
                            </p>
                        )}
                        <p
                            className="guide-hint"
                            data-testid="guide-hint"
                            aria-live="polite"
                        >
                            {game.preparation.ready
                                ? hint
                                : 'Os movimentos serão liberados após a confirmação.'}
                        </p>
                        <details>
                            <summary>Como jogar</summary>
                            <Steps
                                label="Como jogar"
                                items={STEPS}
                                current={currentStep(game.cue)}
                            />
                        </details>
                    </Panel>
                    <Panel
                        raised
                        aria-label="Teclado"
                        className="swing-keys-panel"
                    >
                        <Eyebrow>Teclado</Eyebrow>
                        <ul
                            className="swing-keys"
                            data-testid="keyboard-legend"
                        >
                            {KEYS.map((group) => (
                                <li key={group.action}>
                                    {group.keys.map((key, index) => (
                                        <span key={key}>
                                            {index > 0 ? ' ' : ''}
                                            <kbd>{key}</kbd>
                                        </span>
                                    ))}{' '}
                                    {group.action}
                                </li>
                            ))}
                        </ul>
                    </Panel>
                    <div>
                        <Button
                            variant="text"
                            aria-expanded={debugDrawer.open}
                            aria-controls={debugDrawer.panelId}
                            onClick={debugDrawer.toggle}
                        >
                            Depuração
                        </Button>
                    </div>
                </div>
            </div>
            <DrawerPanel open={debugDrawer.open} panelId={debugDrawer.panelId}>
                <SwingDebugPanel
                    hands={game.handDebug}
                    head={game.headDebug}
                    grab={game.grabDebug}
                />
            </DrawerPanel>
        </div>
    )
}
