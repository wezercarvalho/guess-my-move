import { DEFAULT_PHYSICS, type Competitor } from '@guess-my-move/marbles'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

import { type UseCameraResult } from '../camera/useCamera.js'
import { Button } from '../design/index.js'
import { MarblePlayerMarkers } from './MarblePlayerMarkers.js'
import { MarblesAppearance } from './MarblesAppearance.js'
import { drawField, type FieldDraw } from './fieldView.js'
import { MarbleRolling } from './marbleRolling.js'
import { PowerMeter } from './PowerMeter.js'
import { type MatchView } from './marblesController.js'
import { type MarblesAppearance as Appearance } from './useMarblesAppearance.js'
import { type MarblesGameView } from './useMarblesGame.js'

export function MarblesPlayfield({
    game,
    match,
    camera,
    appearance,
    ownRole,
    playerNames,
    modeLabel,
    status,
    shotsLabel,
    shotsLeft,
    turn,
    children,
}: {
    game: MarblesGameView
    match: MatchView
    camera: UseCameraResult
    appearance: Appearance
    ownRole: Competitor
    playerNames: Record<Competitor, string> | null
    modeLabel: string
    status: string
    shotsLabel: string
    shotsLeft: number
    turn: string
    children: ReactNode
}) {
    const field = useRef<HTMLCanvasElement>(null)
    const rollingView = useRef<MarbleRolling | null>(null)
    const dialog = useRef<HTMLDialogElement>(null)
    const expandButton = useRef<HTMLButtonElement>(null)
    const wasExpanded = useRef(false)
    const headingId = useId()
    const [expanded, setExpanded] = useState(false)
    const [orientationHintDismissed, setOrientationHintDismissed] =
        useState(false)
    const { aim, opponentIntent, hand } = game
    const { art, shooter, fallback } = appearance
    const shooterOwner = match.turn ?? 'player'

    useEffect(() => {
        const canvas = field.current
        if (!canvas) return undefined
        const scene: FieldDraw = {
            field: match.field,
            decor: match.decor,
            aim,
            opponentIntent,
            hand,
            shooterOwner,
            ownRole,
        }
        if (art) {
            const rolling = (rollingView.current ??= new MarbleRolling())
            const now = performance.now()
            const roomMatch = game.multiplayer.room?.matchNumber ?? 0
            rolling.observe(
                `${roomMatch}:${match.modeId}:${match.round}`,
                match.field,
                match.phase === 'rolling',
                now,
                shooterOwner,
            )
            let frame = 0
            const paint = (time: number) => {
                try {
                    drawField(canvas, scene, {
                        art,
                        style: shooter,
                        rolling,
                        now: time,
                    })
                    if (rolling.hasContacts(time))
                        frame = requestAnimationFrame(paint)
                } catch {
                    drawField(canvas, scene)
                    fallback()
                }
            }
            paint(now)
            return () => cancelAnimationFrame(frame)
        }
        rollingView.current = null
        drawField(canvas, scene)
        return undefined
    }, [
        match,
        game.multiplayer.room?.matchNumber,
        aim,
        opponentIntent,
        hand,
        art,
        shooter,
        fallback,
        shooterOwner,
        ownRole,
    ])

    // O campo e os controles preservam seus nós ao trocar a apresentação do diálogo.
    function toggle() {
        const panel = dialog.current
        if (!panel) return
        if (expanded) {
            if (wasExpanded.current) {
                panel.close()
                panel.show()
            }
            setExpanded(false)
        } else {
            if (typeof panel.showModal === 'function') {
                panel.close()
                panel.showModal()
                wasExpanded.current = true
            }
            setExpanded(true)
        }
        expandButton.current?.focus({ preventScroll: true })
    }

    const surface = (
        <div className="marbles-field-surface">
            <canvas
                ref={field}
                className="marbles-field"
                data-theme={art ? 'realistic' : 'classic'}
                style={
                    art
                        ? {
                              backgroundImage: `url("${art.ground.src}")`,
                          }
                        : undefined
                }
                width={DEFAULT_PHYSICS.width}
                height={DEFAULT_PHYSICS.height}
                role="img"
                aria-label="Campo do jogo, visto de cima"
            />
            <MarblePlayerMarkers
                field={match.field}
                resting={match.decor?.resting}
                shooterOwner={shooterOwner}
                ownRole={ownRole}
                names={playerNames}
            />
        </div>
    )

    return (
        <dialog
            ref={dialog}
            open
            className="ds-panel marbles-field-panel"
            data-expanded={expanded}
            aria-labelledby={headingId}
            aria-modal={expanded ? true : undefined}
            onCancel={(event) => {
                event.preventDefault()
                if (expanded) toggle()
            }}
        >
            <div className="marbles-field-header">
                <div>
                    {expanded && <p className="match-mode">{modeLabel}</p>}
                    <h2 id={headingId} data-testid="round-number">
                        Rodada {match.round + 1} de {match.roundsPerMatch}
                    </h2>
                </div>
                <div className="marbles-field-header__actions">
                    <MarblesAppearance appearance={appearance} />
                    <button
                        ref={expandButton}
                        type="button"
                        className="ds-button ds-button--secondary"
                        onClick={toggle}
                    >
                        {expanded
                            ? 'Sair do campo expandido'
                            : 'Expandir campo'}
                    </button>
                </div>
            </div>
            <div className="marbles-field-score" hidden={expanded}>
                {children}
            </div>
            <div className="marbles-field-status">
                <div>
                    <p className="turn-indicator" data-testid="turn">
                        {turn}
                    </p>
                    <p
                        className="round-status"
                        aria-live="polite"
                        data-testid="game-status"
                    >
                        {status}
                    </p>
                    {game.failureReason && (
                        <p className="round-error" role="alert">
                            Motivo: {game.failureReason}
                        </p>
                    )}
                </div>
                <p className="shot-counter" data-testid="shots-left">
                    <strong>{shotsLeft}</strong> {shotsLabel}
                </p>
            </div>
            <div className="marbles-field-stage">
                {expanded && !orientationHintDismissed && (
                    <aside
                        className="marbles-field-rotate"
                        aria-label="Dica de orientação"
                    >
                        <p>Vire o celular para ver o campo maior.</p>
                        <Button
                            variant="text"
                            onClick={() => {
                                setOrientationHintDismissed(true)
                                expandButton.current?.focus({
                                    preventScroll: true,
                                })
                            }}
                        >
                            Continuar assim
                        </Button>
                    </aside>
                )}
                {game.shotControl === 'twoHand' ? (
                    <div className="marbles-arena">
                        {surface}
                        <PowerMeter
                            power={game.controls?.power ?? 0}
                            handVisible={game.controls?.leftVisible ?? false}
                        />
                    </div>
                ) : (
                    surface
                )}
            </div>
            {expanded && (
                <div className="marbles-field-camera">
                    <p role="status">
                        {camera.isActive
                            ? 'Câmera ativa'
                            : (camera.errorMessage ?? 'Câmera desligada')}
                    </p>
                    <Button
                        variant="secondary"
                        disabled={camera.status === 'requesting'}
                        onClick={
                            camera.isActive
                                ? camera.stop
                                : () => void camera.start()
                        }
                    >
                        {camera.isActive
                            ? 'Parar câmera'
                            : camera.status === 'requesting'
                              ? 'Ativando câmera…'
                              : 'Ativar câmera'}
                    </Button>
                </div>
            )}
        </dialog>
    )
}
