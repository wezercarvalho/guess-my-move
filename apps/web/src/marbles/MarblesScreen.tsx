import { modes, type Outcome } from '@guess-my-move/marbles'
import { useRef } from 'react'

import { CameraActivation, CameraPanel } from '../camera/CameraPanel.js'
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
import { HandOverlay } from '../round/HandOverlayView.js'
import { PrivacyNotice } from '../shared/PrivacyNotice.js'
import { BOT_LEVEL_LABEL } from './botOptions.js'
import { MarblesAppearance } from './MarblesAppearance.js'
import { MarblesDebugPanel } from './MarblesDebugPanel.js'
import { MarblesPlayfield } from './MarblesPlayfield.js'
import { MarblesResult } from './MarblesResult.js'
import { type MatchView, type TwoHandAimView } from './marblesController.js'
import { MarblesSetup, ShotControlSelection } from './MarblesSetup.js'
import { MultiplayerLobby } from './MultiplayerLobby.js'
import {
    onlineTurn,
    onlineWaiting,
    otherPlayer,
    playerLabel,
    playerName,
} from './onlinePresentation.js'
import { marblePlayerColor } from './playerColors.js'
import { ShotGuide } from './ShotGuide.js'
import {
    type MarblesDeps,
    type MarblesGameView,
    useMarblesGame,
} from './useMarblesGame.js'
import { useMarblesAppearance } from './useMarblesAppearance.js'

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

/** O que falta no tiro com as duas mãos: mãos à vista, força, direção e o joinha. */
function twoHandStatus(controls: TwoHandAimView | null): string {
    if (!controls || (!controls.leftVisible && !controls.rightVisible))
        return 'Mostre as duas mãos para a câmera.'
    if (controls.releasing) return 'Soltando…'
    if (!controls.direction) return 'Aponte com o indicador da mão direita.'
    return 'Força e direção prontas. Faça joinha 👍 para soltar.'
}

function statusText(game: MarblesGameView): string {
    if (game.playType === 'online') {
        const { room, connection } = game.multiplayer
        if (connection !== 'connected')
            return 'Conexão interrompida. Tentando reconectar…'
        if (!room) return 'Crie uma sala ou entre com o código.'
        if (room.status === 'paused')
            return onlineWaiting(
                room,
                game.multiplayer.access?.role ?? 'player',
            )
        if (!room.match)
            return onlineWaiting(
                room,
                game.multiplayer.access?.role ?? 'player',
            )
        if (room.intent)
            return `Tiro de ${playerName(room, room.intent.competitor)} confirmado. Aguarde a bolinha parar.`
        if (room.match.phase === 'rolling')
            return onlineTurn(room, game.multiplayer.access?.role ?? 'player')
                .now
        if (room.match.phase === 'round-over')
            return `Rodada encerrada. ${onlineTurn(room, game.multiplayer.access?.role ?? 'player').next}`
        if (room.match.phase === 'match-over')
            return room.match.matchOutcome === 'draw'
                ? 'Partida encerrada: empate. Vocês podem jogar novamente nesta sala.'
                : `Partida encerrada. ${playerName(room, room.match.matchOutcome === 'win' ? 'player' : 'opponent')} venceu. Vocês podem jogar novamente nesta sala.`
        if (
            room.match.phase === 'player-turn' ||
            room.match.phase === 'opponent-turn'
        ) {
            if (!isOwnTurn(game))
                return `Vez de ${playerName(room, room.match.turn ?? 'player')}. Aguarde seu turno.`
            if (game.failureReason)
                return 'O detector falhou. Pare e ative a câmera novamente.'
            if (game.cameraFailed) return 'Libere o acesso à câmera para jogar.'
            if (game.trackerStatus !== 'ready')
                return 'Sua vez. Ative a câmera para jogar.'
            if (game.shotControl === 'twoHand')
                return `Sua vez. ${twoHandStatus(game.controls)}`
            if (!game.debug.handVisible)
                return 'Sua vez. Mostre a mão inteira para a câmera.'
            if (game.aim?.kind !== 'pinch') return 'Sua vez. Feche a pinça.'
            return game.aim.shot
                ? 'Mira pronta. Abra os dedos.'
                : 'Mirando: afaste mais a mão.'
        }
    }
    if (game.failureReason)
        return 'O detector falhou. Pare e ative a câmera novamente.'
    if (game.cameraFailed)
        return 'Sem câmera não há jogo. Libere o acesso no navegador.'
    const match = game.match
    if (!match) {
        return game.trackerStatus === 'loading'
            ? 'Carregando o detector…'
            : 'Escolha o modo e o adversário e comece.'
    }
    switch (match.phase) {
        case 'player-turn':
            if (game.trackerStatus !== 'ready')
                return 'Ative a câmera para jogar.'
            if (game.shotControl === 'twoHand')
                return twoHandStatus(game.controls)
            if (!game.debug.handVisible)
                return 'Mostre a mão inteira para a câmera.'
            if (game.aim?.kind === 'pinch') {
                return game.aim.shot
                    ? 'Mira pronta. Abra os dedos.'
                    : 'Mirando: afaste mais a mão.'
            }
            return 'Sua vez. Feche a pinça.'
        case 'opponent-turn':
            return match.opponent === 'bot'
                ? 'Vez do bot…'
                : 'Vez da outra pessoa…'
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
function Scoreboard({
    match,
    final = false,
}: {
    match: MatchView
    final?: boolean
}) {
    return (
        <ol
            className={final ? 'marbles-result-rounds' : 'marbles-scoreboard'}
            aria-label="Placar das rodadas"
        >
            {Array.from({ length: match.roundsPerMatch }, (_unused, index) => {
                const outcome = match.roundOutcomes[index]
                const current = !final && index === match.round && !outcome
                return (
                    <li
                        key={index}
                        className={`marbles-score marbles-score--${outcome ?? 'pending'}`}
                        aria-current={current ? 'step' : undefined}
                        data-testid={`round-${index + 1}`}
                    >
                        <span>Rodada {index + 1}</span>
                        <strong>
                            {outcome
                                ? OUTCOME_LABEL[outcome]
                                : current
                                  ? 'Em jogo'
                                  : 'Pendente'}
                        </strong>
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

    const appearance = useMarblesAppearance()
    const debugDrawer = useDrawer()
    const selectedMode = modes.find((m) => m.id === game.modeId) ?? modes[0]
    const match = game.match
    const finished = match?.phase === 'match-over'
    const guideMode = selectedMode.create()
    const ready = isOwnTurn(game) && game.trackerStatus === 'ready'
    const online = game.playType === 'online'
    const ownRole = game.multiplayer.access?.role ?? 'player'
    const onlineRoom = game.multiplayer.room
    const turnFeedback =
        onlineRoom && online ? onlineTurn(onlineRoom, ownRole) : null
    const modeLabel = `${selectedMode.name} · ${
        online
            ? onlineRoom?.match
                ? `Online · ${playerName(onlineRoom, 'player')} × ${playerName(onlineRoom, 'opponent')}`
                : 'Online'
            : match?.opponent === 'bot'
              ? `Contra o bot · ${BOT_LEVEL_LABEL[game.botLevel]}`
              : 'Contra a meta'
    }`
    const shotsOwner = game.match?.turn ?? 'player'
    const shotsLeft = game.match?.shotsLeft[shotsOwner] ?? 0
    const shotsLabel =
        shotsOwner === ownRole
            ? 'Seus tiros restantes'
            : game.match?.opponent === 'bot'
              ? 'Tiros do bot restantes'
              : onlineRoom
                ? `Tiros de ${playerName(onlineRoom, shotsOwner)} restantes`
                : 'Tiros da outra pessoa restantes'

    const status = statusText(game)
    const turn =
        online && game.multiplayer.connection !== 'connected'
            ? 'Conexão interrompida'
            : (turnFeedback?.now ??
              (match?.phase === 'opponent-turn'
                  ? 'Vez do bot'
                  : match?.phase === 'round-over'
                    ? 'Rodada encerrada'
                    : match?.phase === 'rolling'
                      ? 'Tiro em movimento'
                      : 'Sua vez'))
    const result = finished ? (
        <MarblesResult
            outcome={match.matchOutcome}
            label={
                match.matchOutcome
                    ? OUTCOME_LABEL[match.matchOutcome]
                    : 'Partida encerrada'
            }
            rounds={match.roundOutcomes}
        />
    ) : null

    const guide = (
        <ShotGuide
            mode={guideMode}
            opponent={match?.opponent ?? game.opponent}
            shotControl={game.shotControl}
            ready={ready}
            aiming={game.aim?.kind === 'pinch'}
            shotReady={game.aim?.kind === 'pinch' && game.aim.shot !== null}
            controls={game.controls}
        />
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
                <Eyebrow>
                    {game.choosing
                        ? 'Bolinhas de gude'
                        : finished
                          ? 'Fim da partida'
                          : match
                            ? 'Em partida'
                            : 'Sala online'}
                </Eyebrow>
                <h1>Bolita</h1>
                {!finished && (!camera.isActive || game.choosing) && (
                    <CameraActivation camera={camera} />
                )}
                {!game.choosing && (
                    <div className="marbles-context">
                        <p className="match-mode" data-testid="match-mode">
                            {modeLabel}
                        </p>
                        {!online && match && !finished && (
                            <Button
                                variant="secondary"
                                onClick={game.changeMode}
                            >
                                Trocar de modo
                            </Button>
                        )}
                    </div>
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
                    {match && !finished && (
                        <MarblesPlayfield
                            game={game}
                            match={match}
                            camera={camera}
                            appearance={appearance}
                            ownRole={ownRole}
                            playerNames={
                                onlineRoom
                                    ? {
                                          player: playerName(
                                              onlineRoom,
                                              'player',
                                          ),
                                          opponent: playerName(
                                              onlineRoom,
                                              'opponent',
                                          ),
                                      }
                                    : null
                            }
                            modeLabel={modeLabel}
                            status={status}
                            shotsLabel={shotsLabel}
                            shotsLeft={shotsLeft}
                            turn={turn}
                        >
                            <Scoreboard match={match} />
                            {match.scoreLabel && (
                                <p
                                    className="round-yield"
                                    data-testid="round-yield"
                                >
                                    {match.scoreLabel}:{' '}
                                    {online && onlineRoom
                                        ? `${playerLabel(onlineRoom, ownRole, ownRole)} ${match.roundYield[ownRole]} × ${match.roundYield[otherPlayer(ownRole)]} ${playerName(onlineRoom, otherPlayer(ownRole))}`
                                        : match.opponent === 'bot'
                                          ? `Você ${match.roundYield.player} × ${match.roundYield.opponent} Bot`
                                          : match.roundYield.player}
                                </p>
                            )}
                            {turnFeedback && (
                                <p
                                    className="marbles-next-turn"
                                    data-testid="next-turn"
                                >
                                    {turnFeedback.next}
                                </p>
                            )}
                            {(online || match.opponent === 'bot') && (
                                <p
                                    className="marbles-legend"
                                    data-testid="legend"
                                >
                                    <span
                                        className="swatch"
                                        style={{
                                            backgroundColor: marblePlayerColor(
                                                ownRole,
                                                ownRole,
                                            ),
                                        }}
                                        aria-hidden="true"
                                    />
                                    {onlineRoom
                                        ? playerLabel(
                                              onlineRoom,
                                              ownRole,
                                              ownRole,
                                          )
                                        : 'Você'}
                                    <span
                                        className="swatch"
                                        style={{
                                            backgroundColor: marblePlayerColor(
                                                otherPlayer(ownRole),
                                                ownRole,
                                            ),
                                        }}
                                        aria-hidden="true"
                                    />
                                    {onlineRoom
                                        ? playerName(
                                              onlineRoom,
                                              otherPlayer(ownRole),
                                          )
                                        : 'Bot'}
                                </p>
                            )}
                        </MarblesPlayfield>
                    )}
                    {!online && finished && (
                        <Panel className="marbles-result" data-testid="endgame">
                            {result}
                            <div className="marbles-lobby__actions">
                                <Button onClick={game.playAgain}>
                                    Jogar de novo
                                </Button>
                                <Button
                                    variant="secondary"
                                    onClick={game.changeMode}
                                >
                                    Trocar de modo
                                </Button>
                            </div>
                        </Panel>
                    )}
                    {(game.choosing || online) && (
                        <section
                            className="marbles-setup"
                            data-testid={game.choosing ? 'setup' : undefined}
                            aria-label={
                                game.choosing
                                    ? 'Preparação da partida'
                                    : undefined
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
                            {!match && (
                                <MarblesAppearance
                                    appearance={appearance}
                                    setup
                                />
                            )}
                            {online ? (
                                <MultiplayerLobby
                                    game={game}
                                    roomStatus={status}
                                    result={result}
                                />
                            ) : (
                                <MarblesSetup game={game} />
                            )}
                        </section>
                    )}
                    {(finished || (!match && !onlineRoom)) && (
                        <p
                            className="sr-only"
                            aria-live="polite"
                            data-testid="game-status"
                        >
                            {status}
                        </p>
                    )}
                </div>
                <div className="marbles-side">
                    {finished && (
                        <Panel aria-label="Resultado por rodada">
                            <h2>Resultado por rodada</h2>
                            <Scoreboard match={match} final />
                        </Panel>
                    )}
                    {!finished && (
                        <Panel
                            raised
                            aria-label="Como jogar"
                            className="marbles-play-guide"
                        >
                            {match ? (
                                <>
                                    <details className="marbles-support-details">
                                        <summary>Como jogar</summary>
                                        {guide}
                                    </details>
                                    <details className="marbles-support-details">
                                        <summary>Controle de tiro</summary>
                                        <ShotControlSelection game={game} />
                                    </details>
                                </>
                            ) : (
                                <>
                                    <Eyebrow>Como jogar</Eyebrow>
                                    {guide}
                                </>
                            )}
                        </Panel>
                    )}
                    <div
                        className="marbles-camera"
                        hidden={finished && !camera.isActive}
                    >
                        <CameraPanel
                            camera={camera}
                            videoRef={videoRef}
                            overlay={<HandOverlay canvasRef={overlayRef} />}
                            hideInactivePreview
                            collapsiblePreview={Boolean(match)}
                            externalActivation={!finished}
                            footer={<PrivacyNotice />}
                        />
                        {!match && game.failureReason && (
                            <p className="round-error" role="alert">
                                Motivo: {game.failureReason}
                            </p>
                        )}
                    </div>
                    {!finished && (
                        <div className="marbles-support-tools">
                            <Button
                                variant="text"
                                aria-expanded={debugDrawer.open}
                                aria-controls={debugDrawer.panelId}
                                onClick={debugDrawer.toggle}
                            >
                                Depuração
                            </Button>
                        </div>
                    )}
                </div>
            </div>
            <DrawerPanel
                open={!finished && debugDrawer.open}
                panelId={debugDrawer.panelId}
            >
                <MarblesDebugPanel
                    debug={game.debug}
                    shotControl={game.shotControl}
                    controls={game.controls}
                />
            </DrawerPanel>
        </div>
    )
}
