import { PreparationOverlay } from './PreparationOverlay.js'
import { type SwingOnlineBridge } from './multiplayerClient.js'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

import { CameraPanel } from '../camera/CameraPanel.js'
import { type GetUserMedia } from '../camera/cameraService.js'
import { useCamera } from '../camera/useCamera.js'
import { Button, Panel, SegmentedControl, Steps } from '../design/index.js'
import { HandOverlay } from '../round/HandOverlayView.js'
import { PrivacyNotice } from '../shared/PrivacyNotice.js'
import { DEFAULT_CITY_MAP, type CityMap } from './cityCatalog.js'
import { useSwingAppearance } from './useSwingAppearance.js'
import { type SwingVisual } from './swingVisual.js'
import {
    KEYS,
    STEPS,
    currentStep,
    calibrationPhase,
    gripStatusLine,
    guideHint,
    statusLine,
} from './guide.js'
import { type FeedbackInput } from './feedback.js'
import { SwingCalibration } from './SwingCalibration.js'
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
    if (!game.preparation.ready) return 'Prepare os controles.'
    if (game.waitingForHands)
        return game.preparation.handCount === 2
            ? 'Mostre as duas mãos à câmera para jogar.'
            : 'Mostre a mão à câmera para jogar.'
    if (game.hud.gripped)
        return gripStatusLine(
            game.lookMode === 'face' && game.faceVisible
                ? game.headClimb
                : null,
        )
    if (game.preparation.mode === 'keyboard' && game.cue === 'start')
        return 'Pressione Espaço para lançar a teia.'
    return statusLine(game.cue)
}

const SWING_VISUALS: readonly { value: SwingVisual; label: string }[] = [
    { value: 'classic', label: 'Clássico' },
    { value: 'detailed', label: 'Detalhado' },
]

const SIDE_NAMES = { '-1': 'esquerda', '0': 'centro', '1': 'direita' } as const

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
    const workspace = useRef<HTMLDialogElement>(null)
    const surface = useRef<HTMLDialogElement>(null)
    const surfaceModal = useRef(false)
    const expandButton = useRef<HTMLButtonElement>(null)
    const usedExpansion = useRef(false)
    const [entered, setEntered] = useState(false)
    const focusScene = useRef(false)
    const [expanded, setExpanded] = useState(false)
    const [orientationDismissed, setOrientationDismissed] = useState(false)
    const [choosing, setChoosing] = useState(false)
    const [panel, setPanel] = useState<
        'settings' | 'camera' | 'help' | 'debug' | null
    >(null)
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
    const visualId = useId()
    const visualAvailable = map.id === DEFAULT_CITY_MAP.id
    const appearance = useSwingAppearance(
        visualAvailable,
        game.phase === 'playing',
        game.setVisual,
    )
    const preparing = game.phase !== 'error' && !game.preparation.ready
    const cameraVisible = preparing
        ? !choosing && game.preparation.mode !== 'keyboard'
        : panel === 'camera'
    const { recalibrate } = game

    // This dialog holds the same video during preparation, play and preview.
    useLayoutEffect(() => {
        const element = surface.current
        if (!element) return
        const modal = !preparing && panel !== null
        if (element.open && surfaceModal.current !== modal) {
            if (typeof element.close === 'function') element.close()
            else element.open = false
        }
        if (modal && !element.open) {
            if (typeof element.showModal === 'function') element.showModal()
            else element.open = true
        } else if (preparing && !element.open) element.open = true
        else if (!preparing && !modal && element.open) {
            if (typeof element.close === 'function') element.close()
            else element.open = false
        }
        surfaceModal.current = modal
    }, [panel, preparing])

    useLayoutEffect(() => {
        const element = workspace.current
        if (!element) return
        if (expanded && typeof element.showModal === 'function') {
            element.close()
            element.showModal()
        } else if (!expanded && !element.open) element.open = true
        if (
            (expanded || usedExpansion.current) &&
            !expandButton.current?.disabled
        )
            expandButton.current?.focus({ preventScroll: true })
    }, [expanded])

    useLayoutEffect(() => {
        if (focusScene.current && game.preparation.ready) {
            focusScene.current = false
            sceneRef.current?.focus({ preventScroll: true })
        }
    }, [game.preparation.ready])

    function openExpanded() {
        usedExpansion.current = true
        setExpanded(true)
    }

    function exitExpanded() {
        const element = workspace.current
        if (typeof element?.close === 'function') element.close()
        setExpanded(false)
    }

    function startCalibration() {
        setPanel(null)
        if (expanded) exitExpanded()
        recalibrate()
    }

    function chooseKeyboard() {
        game.setControlMode('keyboard')
        stopCamera()
    }

    function enter() {
        setEntered(true)
        focusScene.current = true
        game.confirmPreparation()
    }
    const { stream, stop: stopCamera } = camera
    useEffect(() => {
        onPrepared?.(game.preparation.ready)
    }, [onPrepared, game.preparation.ready])
    const previousPreparationRound = useRef(preparationRound)
    useEffect(() => {
        if (previousPreparationRound.current !== preparationRound) {
            previousPreparationRound.current = preparationRound
            setPanel(null)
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
        const measure = () => {
            if (stage.clientWidth && stage.clientHeight)
                resize(stage.clientWidth, stage.clientHeight)
        }
        const observer = new ResizeObserver(measure)
        observer.observe(stage)
        measure()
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

    const surfaceTitle =
        panel === 'settings'
            ? 'Ajustes'
            : panel === 'camera'
              ? 'Prévia da câmera'
              : panel === 'debug'
                ? 'Depuração'
                : 'Como jogar'

    return (
        <dialog
            ref={workspace}
            open
            aria-labelledby="swing-title"
            className="swing-screen"
            data-expanded={expanded}
            data-preparing={preparing}
            data-visual={visualAvailable ? appearance.applied : 'classic'}
            onCancel={(event) => {
                event.preventDefault()
                if (expanded) exitExpanded()
            }}
        >
            <header className="swing-header">
                <div>
                    <h1 id="swing-title">
                        {preparing ? 'Calibrar controles' : 'Teia Urbana'}
                    </h1>
                    <p className="swing-lead">
                        {preparing && 'Teia Urbana · '}
                        {map.name} · {map.region}
                    </p>
                </div>
                <div className="swing-header__actions">
                    {visualAvailable && game.phase !== 'error' && (
                        <div className="swing-appearance">
                            <SegmentedControl
                                legend="Visual da partida"
                                name={visualId}
                                options={SWING_VISUALS}
                                value={appearance.visual}
                                onChange={appearance.select}
                            />
                            {appearance.loading && (
                                <small role="status">
                                    Carregando Hora azul…
                                </small>
                            )}
                            {appearance.failed && (
                                <small role="status">
                                    Hora azul indisponível. Selecione Detalhado
                                    para tentar novamente.
                                </small>
                            )}
                        </div>
                    )}
                    {onChangeMap && !expanded && (
                        <Button variant="text" onClick={onChangeMap}>
                            {preparing ? 'Cancelar' : 'Trocar mapa'}
                        </Button>
                    )}
                    {preparing && entered && !onChangeMap && (
                        <Button
                            variant="text"
                            onClick={() => setChoosing(true)}
                        >
                            Trocar controle
                        </Button>
                    )}
                    {(!preparing || expanded) && (
                        <button
                            type="button"
                            className="ds-button ds-button--secondary"
                            ref={expandButton}
                            onClick={expanded ? exitExpanded : openExpanded}
                            disabled={!game.preparation.ready && !expanded}
                        >
                            {expanded ? 'Sair da tela cheia' : 'Tela cheia'}
                        </button>
                    )}
                    {!preparing && (
                        <Button
                            variant="secondary"
                            onClick={() => setPanel('settings')}
                        >
                            Ajustes
                        </Button>
                    )}
                </div>
            </header>

            <section
                className="swing-playfield"
                aria-label="Cidade"
                hidden={preparing}
            >
                <div
                    ref={stageRef}
                    data-gripped={
                        appearance.applied === 'detailed' && game.hud.gripped
                    }
                    className="swing-stage"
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
                    </dl>
                    <p className="swing-web-meter">
                        Teia ·{' '}
                        <strong data-testid="hud-web">
                            {game.hud.gripped
                                ? 'Agarrado'
                                : webLabel(game.hud.webSides)}
                        </strong>
                    </p>
                    <div className="swing-context">
                        <p
                            aria-live="polite"
                            className="round-status"
                            data-testid={preparing ? undefined : 'game-status'}
                        >
                            {statusText(game)}
                        </p>
                        {game.phase === 'error' && (
                            <p className="round-error" role="alert">
                                Motivo: {game.failure}
                            </p>
                        )}
                        {game.preparation.ready && !game.waitingForHands && (
                            <p className="guide-hint" data-testid="guide-hint">
                                {game.preparation.mode === 'keyboard'
                                    ? 'Z e X lançam de cada lado.'
                                    : hint}
                            </p>
                        )}
                    </div>
                    {camera.isActive && (
                        <span className="swing-live-camera">Câmera ativa</span>
                    )}
                    {game.preparation.ready && (
                        <SwingFeedback input={feedbackInput} />
                    )}
                </div>
                {!orientationDismissed && (
                    <div className="swing-orientation">
                        <p>Gire o celular para ver mais da cidade.</p>
                        <Button
                            variant="text"
                            onClick={() => setOrientationDismissed(true)}
                        >
                            Ignorar
                        </Button>
                    </div>
                )}
                <footer className="swing-stage-footer">
                    <p className="swing-credit" data-testid="map-credit">
                        {game.attribution.includes('OpenStreetMap') ? (
                            <a href="swing/LICENSE.txt">{game.attribution}</a>
                        ) : (
                            game.attribution
                        )}
                    </p>
                    <Button variant="text" onClick={() => setPanel('help')}>
                        Como jogar
                    </Button>
                </footer>
                <p className="sr-only">
                    <span data-testid="web-counter">
                        Teias: {game.hud.webs}
                    </span>{' '}
                    <span data-testid="distance">
                        Distância: {game.hud.distance} m
                    </span>
                </p>
            </section>

            <dialog
                ref={surface}
                aria-labelledby="swing-surface-title"
                className="swing-surface"
                data-preparation={preparing}
                onCancel={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    setPanel(null)
                }}
            >
                {preparing ? (
                    <>
                        <p className="sr-only" data-testid="game-status">
                            {statusText(game)}
                        </p>
                    </>
                ) : (
                    panel && (
                        <>
                            <header className="swing-surface-header">
                                <h2 id="swing-surface-title">{surfaceTitle}</h2>
                                <Button
                                    variant="text"
                                    onClick={() =>
                                        setPanel(
                                            panel === 'camera' ||
                                                panel === 'debug'
                                                ? 'settings'
                                                : null,
                                        )
                                    }
                                >
                                    {panel === 'camera' || panel === 'debug'
                                        ? 'Voltar'
                                        : 'Fechar'}
                                </Button>
                            </header>
                            {panel === 'settings' && (
                                <div className="swing-menu-actions">
                                    <Button
                                        variant="secondary"
                                        onClick={startCalibration}
                                    >
                                        Recalibrar controles
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        onClick={() => setPanel('camera')}
                                    >
                                        Ver prévia da câmera
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        onClick={() => setPanel('help')}
                                    >
                                        Como jogar
                                    </Button>
                                    {!online && (
                                        <Button
                                            variant="secondary"
                                            onClick={() => {
                                                setPanel(null)
                                                if (expanded) exitExpanded()
                                                game.restart()
                                            }}
                                            disabled={game.phase !== 'playing'}
                                        >
                                            Reiniciar passeio
                                        </Button>
                                    )}
                                    {camera.isActive && (
                                        <Button
                                            variant="text"
                                            onClick={() => {
                                                setPanel(null)
                                                camera.stop()
                                            }}
                                        >
                                            Desativar câmera
                                        </Button>
                                    )}
                                    <Button
                                        variant="text"
                                        onClick={() => setPanel('debug')}
                                    >
                                        Depuração
                                    </Button>
                                </div>
                            )}
                            {panel === 'help' && (
                                <Panel aria-label="Passeio">
                                    <Steps
                                        label="Como jogar"
                                        items={STEPS}
                                        current={currentStep(game.cue)}
                                    />
                                    <h3>Teclado</h3>
                                    <ul
                                        className="swing-keys"
                                        data-testid="keyboard-legend"
                                    >
                                        {KEYS.map((group) => (
                                            <li key={group.action}>
                                                {group.keys.map((key) => (
                                                    <kbd key={key}>{key}</kbd>
                                                ))}{' '}
                                                {group.action}
                                            </li>
                                        ))}
                                    </ul>
                                </Panel>
                            )}
                            {panel === 'debug' && (
                                <SwingDebugPanel
                                    hands={game.handDebug}
                                    head={game.headDebug}
                                    grab={game.grabDebug}
                                />
                            )}
                        </>
                    )
                )}
                <SwingCalibration
                    game={game}
                    preparing={preparing}
                    cameraActive={camera.isActive}
                    choosing={choosing}
                    returning={entered}
                    onChoose={() => setChoosing((current) => !current)}
                    onKeyboard={chooseKeyboard}
                    onEnter={enter}
                    cameraPanel={
                        <div
                            className="swing-camera-surface"
                            data-visible={cameraVisible}
                            inert={!cameraVisible}
                        >
                            <CameraPanel
                                camera={camera}
                                videoRef={videoRef}
                                hideInactivePreview
                                footer={<PrivacyNotice />}
                                overlay={
                                    <>
                                        <HandOverlay canvasRef={overlayRef} />
                                        {camera.isActive &&
                                            preparing &&
                                            game.preparation.step !==
                                                'ready' && (
                                                <PreparationOverlay
                                                    handCount={
                                                        game.preparation
                                                            .handCount
                                                    }
                                                    leftRecognized={
                                                        game.preparation.palms
                                                            .left
                                                    }
                                                    rightRecognized={
                                                        game.preparation.palms
                                                            .right
                                                    }
                                                    phase={calibrationPhase(
                                                        game.preparation.step,
                                                    )}
                                                    videoRef={videoRef}
                                                />
                                            )}
                                    </>
                                }
                            />
                        </div>
                    }
                />
            </dialog>
        </dialog>
    )
}
