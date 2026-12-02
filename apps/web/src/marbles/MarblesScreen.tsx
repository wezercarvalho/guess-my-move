import { DEFAULT_PHYSICS, modes, type Outcome } from '@guess-my-move/marbles'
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
    useDrawer,
} from '../design/index.js'
import { HandOverlay } from '../round/HandOverlay.js'
import { PrivacyNotice } from '../shared/PrivacyNotice.js'
import { BOT_LEVEL_LABEL } from './botOptions.js'
import { drawField } from './fieldView.js'
import { MarblesDebugPanel } from './MarblesDebugPanel.js'
import { type MatchView } from './marblesController.js'
import { MarblesSetup, ShotControlSelection } from './MarblesSetup.js'
import { MultiplayerLobby } from './MultiplayerLobby.js'
import {
    onlineTurn,
    onlineWaiting,
    otherPlayer,
    playerLabel,
    playerName,
} from './onlinePresentation.js'
import { ShotGuide } from './ShotGuide.js'
import {
    type MarblesDeps,
    type MarblesGameView,
    useMarblesGame,
} from './useMarblesGame.js'

export interface MarblesScreenProps {
    /** `getUserMedia` injetável para teste (o navegador resolve por padrão). */
    cameraGetUserMedia?: GetUserMedia | null
    deps?: MarblesDeps
}

const OUTCOME_LABEL: Record<Outcome, string> = {
    win: 'Vitória',
    loss: 'Derrota',
    draw: 'Empate',
}

const ROUND_LABEL: Record<Outcome, string> = {
    win: 'Venceu',
    loss: 'Perdeu',
    draw: 'Empatou',
}

/**
 * Uma linha de status: o que fazer agora. Cobre sem câmera, detector carregando,
 * mão não vista, sua vez, vez do bot, rodada vencida/empatada/perdida, partida
 * encerrada e falha do detector. Os detalhes ficam no guia "Como jogar".
 */
function isOwnTurn(game: MarblesGameView): boolean {
    const role =
        game.playType === 'online' ? game.multiplayer.access?.role : 'player'
    return (
        game.match?.turn === role &&
        game.match?.phase ===
            (role === 'opponent' ? 'opponent-turn' : 'player-turn')
    )
}

function statusText(game: MarblesGameView): string {
    if (game.playType === 'online') {
        const { room, connection } = game.multiplayer
        if (connection !== 'connected') return 'Conexão interrompida. Tentando reconectar…'
        if (!room) return 'Crie uma sala ou entre com o código.'
        if (room.status === 'paused')
            return onlineWaiting(room, game.multiplayer.access?.role ?? 'player')
        if (!room.match) return onlineWaiting(room, game.multiplayer.access?.role ?? 'player')
        if (room.intent) return `Tiro de ${playerName(room,room.intent.competitor)} confirmado. Aguarde a bolinha parar.`
        if (room.match.phase === 'rolling') return onlineTurn(room,game.multiplayer.access?.role ?? 'player').now
        if (room.match.phase === 'round-over') return `Rodada encerrada. ${onlineTurn(room,game.multiplayer.access?.role ?? 'player').next}`
        if (room.match.phase === 'match-over') return room.match.matchOutcome === 'draw' ? 'Partida encerrada: empate. Vocês podem jogar novamente nesta sala.' : `Partida encerrada. ${playerName(room,room.match.matchOutcome === 'win' ? 'player' : 'opponent')} venceu. Vocês podem jogar novamente nesta sala.`
        if (room.match.phase === 'player-turn' || room.match.phase === 'opponent-turn') {
            if (!isOwnTurn(game)) return `Vez de ${playerName(room, room.match.turn ?? 'player')}. Aguarde seu turno.`
            if (game.failureReason) return 'O detector falhou. Pare e ative a câmera novamente.'
            if (game.cameraFailed) return 'Libere o acesso à câmera para jogar.'
            if (game.trackerStatus !== 'ready') return 'Sua vez. Ative a câmera para jogar.'
            if (!game.debug.handVisible) return 'Sua vez. Mostre a mão inteira para a câmera.'
            if (!game.aim)
                return game.shotControl === 'flick'
                    ? 'Sua vez. Feche a mão.'
                    : 'Sua vez. Feche a pinça.'
            return game.shotControl === 'flick'
                ? 'Armado. Mire e estique o polegar.'
                : game.aim.shot
                  ? 'Mira pronta. Abra os dedos.'
                  : 'Mirando: afaste mais a mão.'
        }
    }
    if (game.failureReason) return 'O detector falhou. Pare e ative a câmera novamente.'
    if (game.cameraFailed) return 'Sem câmera não há jogo. Libere o acesso no navegador.'
    const match = game.match
    if (!match) {
        return game.trackerStatus === 'loading'
            ? 'Carregando o detector…'
            : 'Escolha o modo e o adversário e comece.'
    }
    switch (match.phase) {
        case 'player-turn':
            if (game.trackerStatus !== 'ready') return 'Ative a câmera para jogar.'
            if (!game.debug.handVisible) return 'Mostre a mão inteira para a câmera.'
            if (game.aim) {
                if (game.shotControl === 'flick') return 'Armado. Mire e estique o polegar.'
                return game.aim.shot ? 'Mira pronta. Abra os dedos.' : 'Mirando: afaste mais a mão.'
            }
            return game.shotControl === 'flick'
                ? 'Sua vez. Feche a mão.'
                : 'Sua vez. Feche a pinça.'
        case 'opponent-turn':
            return match.opponent === 'bot' ? 'Vez do bot…' : 'Vez da outra pessoa…'
        case 'rolling':
            return 'Bolinha rolando…'
        case 'round-over':
            return match.lastRoundOutcome
                ? `Rodada: ${ROUND_LABEL[match.lastRoundOutcome]}. Próxima rodada…`
                : 'Fim da rodada.'
        case 'match-over':
            return match.matchOutcome
                ? `Partida encerrada: ${OUTCOME_LABEL[match.matchOutcome]}.`
                : 'Partida encerrada.'
        default:
            return ''
    }
}

/** Placar das rodadas: um marcador por rodada já encerrada. */
function Scoreboard({ match }: { match: MatchView }) {
    return (
        <ol className="marbles-scoreboard" aria-label="Placar das rodadas">
            {Array.from({ length: match.roundsPerMatch }, (_unused, index) => {
                const outcome = match.roundOutcomes[index]
                const label = outcome
                    ? ROUND_LABEL[outcome]
                    : `Rodada ${index + 1}`
                return (
                    <li
                        key={index}
                        className={`marbles-score marbles-score--${outcome ?? 'pending'}`}
                        data-testid={`round-${index + 1}`}
                    >
                        {label}
                    </li>
                )
            })}
        </ol>
    )
}

/**
 * Tela da partida das bolinhas: tela inicial de escolha (modo, adversário,
 * controle de tiro), e durante a partida o campo do modo, a câmera, o placar, a
 * vez, os tiros restantes e o guia. Todo o processamento é local; nenhuma imagem
 * sai do navegador.
 */
export function MarblesScreen({
    cameraGetUserMedia,
    deps,
}: MarblesScreenProps) {
    const camera = useCamera(
        cameraGetUserMedia === undefined
            ? {}
            : { getUserMedia: cameraGetUserMedia },
    )
    const videoRef = useRef<HTMLVideoElement | null>(null)
    const overlayRef = useRef<HTMLCanvasElement | null>(null)
    const fieldRef = useRef<HTMLCanvasElement | null>(null)
    const game = useMarblesGame({
        cameraActive: camera.isActive,
        cameraFailed:
            camera.status === 'denied' ||
            camera.status === 'unavailable' ||
            camera.status === 'error',
        videoRef,
        overlayRef,
        ...(deps === undefined ? {} : { deps }),
    })

    useEffect(() => {
        if (!fieldRef.current || !game.match) return
        drawField(fieldRef.current, {
            field: game.match.field,
            decor: game.match.decor,
            aim: game.aim,
            opponentIntent: game.opponentIntent,
            hand: game.hand,
            shooterOwner: game.match.turn ?? 'player',
        })
    }, [game.match, game.aim, game.opponentIntent, game.hand])

    const debugDrawer = useDrawer()
    const selectedMode = modes.find((m) => m.id === game.modeId) ?? modes[0]
    const matchMode = game.match
        ? (modes.find((m) => m.id === game.match?.modeId) ?? modes[0])
        : null
    const guideMode = (matchMode ?? selectedMode).create()
    const ready = isOwnTurn(game) && game.trackerStatus === 'ready'
    const online = game.playType === 'online'
    const ownRole = online ? game.multiplayer.access?.role : 'player'
    const onlineRoom = game.multiplayer.room
    const turnFeedback = online && onlineRoom ? onlineTurn(onlineRoom, ownRole ?? 'player') : null
    const shotsOwner = game.match?.turn ?? 'player'
    const shotsLeft = game.match?.shotsLeft[shotsOwner] ?? 0
    const shotsLabel =
        shotsOwner === ownRole
            ? 'Seus tiros restantes'
            : game.match?.opponent === 'bot'
              ? 'Tiros do bot restantes'
              : onlineRoom ? `Tiros de ${playerName(onlineRoom,shotsOwner)} restantes` : 'Tiros da outra pessoa restantes'

    const debugToggle = (
        <Button
            variant="text"
            aria-expanded={debugDrawer.open}
            aria-controls={debugDrawer.panelId}
            onClick={debugDrawer.toggle}
        >
            Depuração
        </Button>
    )

    return (
        <div className="marbles-screen">
            <header
                className={
                    game.choosing
                        ? 'marbles-header marbles-header--setup'
                        : 'marbles-header'
                }
            >
                <Eyebrow>Bolinhas de gude</Eyebrow>
                <h1>Bolita</h1>
                {!game.choosing && (
                    <p className="marbles-lead">
                        Mire com a mão e jogue as três rodadas.
                    </p>
                )}
            </header>

            <div
                className={
                    game.choosing
                        ? 'marbles-layout marbles-layout--setup'
                        : 'marbles-layout'
                }
            >
                <div className="marbles-primary">
                    {(game.choosing || online) && (
                        <section
                            className="marbles-setup"
                            data-testid={game.choosing ? 'setup' : undefined}
                            aria-label={
                                game.choosing ? 'Preparação da partida' : undefined
                            }
                        >
                            {game.choosing && (
                                <SegmentedControl
                                    legend="Onde jogar"
                                    name="play-type"
                                    value={game.playType}
                                    options={[
                                        { value: 'local', label: 'Local' },
                                        { value: 'online', label: 'Online' },
                                    ]}
                                    onChange={game.setPlayType}
                                />
                            )}
                            {online && (
                                <MultiplayerLobby
                                    game={game}
                                    modeName={selectedMode.name}
                                />
                            )}
                            {game.choosing && <MarblesSetup game={game} />}
                        </section>
                    )}
                    {!game.choosing && (
                        <Panel
                            aria-labelledby="field-heading"
                            className="marbles-field-panel"
                        >
                            <div className="marbles-toolbar">
                                <h2 id="field-heading">Campo</h2>
                                <ShotControlSelection game={game} />
                            </div>
                            <canvas
                                ref={fieldRef}
                                className="marbles-field"
                                width={DEFAULT_PHYSICS.width}
                                height={DEFAULT_PHYSICS.height}
                                role="img"
                                aria-label="Campo do jogo, visto de cima"
                            />
                        </Panel>
                    )}
                </div>

                <div className="marbles-side">
                    {game.match || onlineRoom ? (
                        <Panel
                            raised
                            aria-label="Rodada"
                            className="marbles-round"
                        >
                            {game.match ? (
                                <>
                                    <p
                                        className="match-mode"
                                        data-testid="match-mode"
                                    >
                                        {matchMode?.name} ·{' '}
                                        {online
                                            ? onlineRoom
                                                ? `Online · ${playerName(onlineRoom, 'player')} × ${playerName(onlineRoom, 'opponent')}`
                                                : 'Online'
                                            : game.match.opponent === 'bot'
                                              ? `Contra o bot · ${BOT_LEVEL_LABEL[game.botLevel]}`
                                              : 'Contra a meta'}
                                    </p>
                                    <p
                                        className="round-number"
                                        data-testid="round-number"
                                    >
                                        Rodada {game.match.round + 1} de{' '}
                                        {game.match.roundsPerMatch}
                                    </p>
                                    <Scoreboard match={game.match} />
                                    {game.match.scoreLabel && (
                                        <p
                                            className="round-yield"
                                            data-testid="round-yield"
                                        >
                                            {game.match.scoreLabel}:{' '}
                                            {online
                                                ? `${onlineRoom ? playerLabel(onlineRoom, ownRole ?? 'player', ownRole ?? 'player') : 'Você'} ${game.match.roundYield[ownRole ?? 'player']} × ${game.match.roundYield[ownRole === 'player' ? 'opponent' : 'player']} ${onlineRoom ? playerName(onlineRoom, otherPlayer(ownRole ?? 'player')) : 'Outra pessoa'}`
                                                : game.match.opponent === 'bot'
                                                  ? `Você ${game.match.roundYield.player} × ${game.match.roundYield.opponent} Bot`
                                                  : game.match.roundYield
                                                        .player}
                                        </p>
                                    )}
                                    <p
                                        className="shot-counter"
                                        data-testid="shots-left"
                                    >
                                        {shotsLabel}: {shotsLeft}
                                    </p>
                                    <p
                                        className="turn-indicator"
                                        data-testid="turn"
                                    >
                                        {online
                                            ? (turnFeedback?.now ??
                                              'Aguardando a partida')
                                            : game.match.opponent === 'bot'
                                              ? game.match.turn === 'player'
                                                  ? 'Sua vez'
                                                  : game.match.turn ===
                                                      'opponent'
                                                    ? 'Vez do bot'
                                                    : '—'
                                              : 'Contra a meta'}
                                    </p>
                                    {turnFeedback && (
                                        <p
                                            className="marbles-next-turn"
                                            data-testid="next-turn"
                                        >
                                            {turnFeedback.next}
                                        </p>
                                    )}
                                    {(online ||
                                        game.match.opponent === 'bot') && (
                                        <p
                                            className="marbles-legend"
                                            data-testid="legend"
                                        >
                                            <span
                                                className="swatch swatch--player"
                                                aria-hidden="true"
                                            />{' '}
                                            {onlineRoom
                                                ? playerLabel(
                                                      onlineRoom,
                                                      'player',
                                                      ownRole ?? 'player',
                                                  )
                                                : 'Você'}
                                            <span
                                                className="swatch swatch--bot"
                                                aria-hidden="true"
                                            />{' '}
                                            {online
                                                ? onlineRoom
                                                    ? playerLabel(
                                                          onlineRoom,
                                                          'opponent',
                                                          ownRole ?? 'player',
                                                      )
                                                    : 'Outra pessoa'
                                                : 'Bot'}
                                        </p>
                                    )}
                                </>
                            ) : (
                                <p
                                    className="round-number"
                                    data-testid="round-number"
                                >
                                    {selectedMode.name} ·{' '}
                                    {online
                                        ? 'Online'
                                        : game.opponent === 'bot'
                                          ? `Contra o bot · ${BOT_LEVEL_LABEL[game.botLevel]}`
                                          : 'Contra a meta'}
                                </p>
                            )}
                            <p
                                aria-live="polite"
                                className="round-status"
                                data-testid="game-status"
                            >
                                {statusText(game)}
                            </p>
                            {game.failureReason && (
                                <p className="round-error" role="alert">
                                    Motivo: {game.failureReason}
                                </p>
                            )}
                            {game.match?.phase === 'match-over' && (
                                <div
                                    className="marbles-endgame"
                                    data-testid="endgame"
                                >
                                    <p className="endgame-result">
                                        {game.match.matchOutcome
                                            ? OUTCOME_LABEL[
                                                  game.match.matchOutcome
                                              ]
                                            : ''}
                                    </p>
                                    {!online && (
                                        <Button onClick={game.playAgain}>
                                            Jogar de novo
                                        </Button>
                                    )}
                                    {!online && (
                                        <Button
                                            variant="secondary"
                                            onClick={game.changeMode}
                                        >
                                            Trocar de modo
                                        </Button>
                                    )}
                                </div>
                            )}
                            {!online &&
                                game.match &&
                                game.match.phase !== 'match-over' && (
                                    <Button
                                        variant="secondary"
                                        onClick={game.changeMode}
                                    >
                                        Trocar de modo
                                    </Button>
                                )}
                        </Panel>
                    ) : (
                        <p
                            className="sr-only"
                            aria-live="polite"
                            data-testid="game-status"
                        >
                            {statusText(game)}
                        </p>
                    )}
                    <Panel raised aria-label="Como jogar">
                        <Eyebrow>Como jogar</Eyebrow>
                        <ShotGuide
                            mode={guideMode}
                            modeId={game.match?.modeId ?? game.modeId}
                            opponent={game.match?.opponent ?? game.opponent}
                            shotControl={game.shotControl}
                            ready={ready}
                            aiming={game.aim !== null}
                            flickPhase={game.debug.flick.phase}
                            shotReady={game.aim?.shot != null}
                            handVisible={game.debug.handVisible}
                            lastResult={game.debug.flick.lastResult}
                        />
                    </Panel>
                    <div className="marbles-camera">
                        <CameraPanel
                            camera={camera}
                            videoRef={videoRef}
                            overlay={<HandOverlay canvasRef={overlayRef} />}
                            hideInactivePreview
                            footer={<PrivacyNotice />}
                        />
                        {!game.match && !onlineRoom && game.failureReason && (
                            <p className="round-error" role="alert">
                                Motivo: {game.failureReason}
                            </p>
                        )}
                    </div>
                    <div className="marbles-support-tools">{debugToggle}</div>
                </div>
            </div>

            <DrawerPanel open={debugDrawer.open} panelId={debugDrawer.panelId}>
                <MarblesDebugPanel
                    debug={game.debug}
                    shotControl={game.shotControl}
                />
            </DrawerPanel>
        </div>
    )
}
