import { ensurePilotRelease } from '../realtime/pilotRelease.js'
import { nicknameSchema } from '@guess-my-move/marbles'
import { type ReactNode, useEffect, useState } from 'react'

import { Button } from '../design/index.js'
import { MarblesSetup } from './MarblesSetup.js'
import {
    onlineWaiting,
    otherPlayer,
    playerLabel,
    playerName,
} from './onlinePresentation.js'
import { type MarblesGameView } from './useMarblesGame.js'

const NICKNAME_KEY = 'guess-my-move:marbles-nickname'

function readNickname(): string {
    try {
        return localStorage.getItem(NICKNAME_KEY) ?? ''
    } catch {
        return ''
    }
}

/** Entrada, configuração e participantes da sala online. */
export function MultiplayerLobby({
    game,
    roomStatus,
    result,
}: {
    game: MarblesGameView
    roomStatus?: string
    result?: ReactNode
}) {
    const [code, setCode] = useState('')
    const [nickname, setNickname] = useState(readNickname)
    const [pending, setPending] = useState(false)
    const [copyMessage, setCopyMessage] = useState('')
    const [localError, setLocalError] = useState('')
    const { room, access, connection, error } = game.multiplayer
    useEffect(() => {
        if (room || access || pending) return
        let active = true
        void ensurePilotRelease(() => active)
        return () => {
            active = false
        }
    }, [room, access, pending])
    const inRoom = room && access
    const connected = connection === 'connected'
    const ownReady = access && room?.players[access.role].ready
    const ownRematch = access && room?.players[access.role].rematchReady
    const validNickname = nicknameSchema.safeParse(nickname).success
    const nicknameInvalid = nickname.length > 0 && !validNickname
    const canCreate = !pending && connection !== 'connecting' && validNickname
    const canJoin = canCreate && Boolean(code.trim())
    const finished = room?.status === 'finished'

    function updateNickname(value: string) {
        setNickname(value)
        try {
            if (value) localStorage.setItem(NICKNAME_KEY, value)
            else localStorage.removeItem(NICKNAME_KEY)
        } catch {
            // O apelido continua disponível nesta página.
        }
    }

    async function command(action: () => Promise<unknown>) {
        setPending(true)
        setLocalError('')
        try {
            await action()
        } catch {
            setLocalError(
                'Não foi possível concluir. Confira a conexão e tente novamente.',
            )
        } finally {
            setPending(false)
        }
    }
    async function copyCode() {
        if (!room) return
        try {
            await navigator.clipboard.writeText(room.roomCode)
            setCopyMessage('Código copiado.')
        } catch {
            setCopyMessage('Selecione o código acima para copiar.')
        }
    }
    const rival = access ? otherPlayer(access.role) : 'opponent'
    const waiting = inRoom && !room.match
    const bothPresent = Boolean(
        room?.players.player.connected && room.players.opponent.connected,
    )
    const roomTitle =
        !connected || room?.status === 'paused'
            ? 'Conexão interrompida'
            : bothPresent
              ? 'Os dois estão na sala'
              : access?.role === 'player'
                ? 'Convide outra pessoa'
                : 'Aguardando início'

    const players = inRoom && (
        <ul className="marbles-players" aria-label="Jogadores na sala">
            {(['player', 'opponent'] as const).map((role) => {
                const person = room.players[role]
                const occupied = person.nickname != null || person.connected
                const current =
                    room.match?.turn === role && room.status === 'playing'
                return (
                    <li
                        key={role}
                        className={`marbles-player marbles-player--${role}`}
                        aria-current={current ? 'true' : undefined}
                    >
                        <strong>
                            {occupied
                                ? playerLabel(room, role, access.role)
                                : 'Vaga disponível'}
                        </strong>
                        <span>
                            {role === 'player' ? 'Anfitrião' : 'Convidado'} ·{' '}
                            {person.connected
                                ? 'Conectado'
                                : occupied
                                  ? 'Desconectado · aguardando retorno'
                                  : 'Aguardando entrada'}
                        </span>
                        <span>
                            {!room.match
                                ? person.connected
                                    ? person.ready
                                        ? 'Pronto'
                                        : 'Ainda não está pronto'
                                    : ''
                                : finished
                                  ? person.rematchReady
                                      ? 'Revanche confirmada'
                                      : 'Aguardando confirmação da revanche'
                                  : room.status === 'paused'
                                    ? 'Partida pausada'
                                    : current
                                      ? room.intent ||
                                        room.match.phase === 'rolling'
                                          ? 'Tiro em andamento'
                                          : 'Agora'
                                      : room.nextTurn === role
                                        ? 'Na sequência'
                                        : 'Aguardando sua vez'}
                        </span>
                        {room.match && (
                            <span>
                                Tiros restantes: {room.match.shotsLeft[role]}
                            </span>
                        )}
                    </li>
                )
            })}
        </ul>
    )

    const lobby = (
        <section
            className={
                inRoom ? 'marbles-lobby marbles-lobby--room' : 'marbles-lobby'
            }
            aria-label="Sala online"
            data-testid={result ? 'endgame' : undefined}
        >
            {!inRoom && (
                <p role="status" className={connected ? 'sr-only' : undefined}>
                    {connection === 'connecting'
                        ? 'Conectando…'
                        : connected
                          ? 'Conectado'
                          : 'Sem conexão com o servidor'}
                </p>
            )}
            {(error || localError) && (
                <p role="alert">{error?.message ?? localError}</p>
            )}
            {inRoom ? (
                <div
                    className={
                        waiting
                            ? 'marbles-room-grid'
                            : 'marbles-room-grid marbles-room-grid--compact'
                    }
                >
                    <div className="marbles-room-main">
                        {result}
                        {waiting && (
                            <>
                                <h2>{roomTitle}</h2>
                                <p aria-live="polite" data-testid="game-status">
                                    {roomStatus ??
                                        onlineWaiting(room, access.role)}
                                </p>
                                <div className="marbles-room-invite">
                                    <div>
                                        <p className="marbles-lobby__hint">
                                            Código da sala
                                        </p>
                                        <strong>{room.roomCode}</strong>
                                    </div>
                                    <Button
                                        variant={
                                            bothPresent
                                                ? 'secondary'
                                                : 'primary'
                                        }
                                        onClick={() => void copyCode()}
                                    >
                                        Copiar código
                                    </Button>
                                </div>
                                {copyMessage && (
                                    <p role="status">{copyMessage}</p>
                                )}
                                <p className="marbles-lobby__hint">
                                    {access.role === 'player'
                                        ? 'Você é a pessoa anfitriã.'
                                        : 'Você é a pessoa convidada.'}
                                </p>
                            </>
                        )}
                        {finished && (
                            <p role="status">
                                {ownRematch
                                    ? `Você confirmou. Aguardando ${playerName(room, rival)} confirmar para começar.`
                                    : room.players[rival].rematchReady
                                      ? `${playerName(room, rival)} quer jogar novamente. Confirme para começar.`
                                      : 'Joguem novamente sem sair: cada pessoa precisa confirmar.'}
                            </p>
                        )}
                        <div className="marbles-lobby__actions">
                            {!room.match && (
                                <Button
                                    variant={
                                        ownReady || !bothPresent
                                            ? 'secondary'
                                            : 'primary'
                                    }
                                    disabled={
                                        pending ||
                                        !connected ||
                                        room.status === 'paused'
                                    }
                                    onClick={() => {
                                        void command(() =>
                                            game.setReady(!ownReady),
                                        )
                                    }}
                                >
                                    {ownReady
                                        ? 'Cancelar prontidão'
                                        : 'Estou pronto'}
                                </Button>
                            )}
                            {room.match?.phase === 'match-over' && (
                                <Button
                                    disabled={
                                        pending || !connected || !finished
                                    }
                                    onClick={() => {
                                        void command(() =>
                                            game.setRematchReady(!ownRematch),
                                        )
                                    }}
                                >
                                    {ownRematch
                                        ? 'Cancelar revanche'
                                        : 'Jogar novamente'}
                                </Button>
                            )}
                            <Button
                                variant="text"
                                disabled={pending}
                                onClick={() => {
                                    void command(game.leaveRoom)
                                }}
                            >
                                Sair da sala
                            </Button>
                        </div>
                        <p className="marbles-lobby__hint">
                            Sair encerra a sala para os dois jogadores.
                        </p>
                    </div>
                    {waiting ? (
                        <div className="marbles-room-players">
                            <h3>Jogadores</h3>
                            {players}
                        </div>
                    ) : (
                        <details className="marbles-room-details">
                            <summary>Jogadores e código da sala</summary>
                            <div className="marbles-room-invite">
                                <p>
                                    Código da sala:{' '}
                                    <strong>{room.roomCode}</strong>
                                </p>
                                <Button
                                    variant="secondary"
                                    onClick={() => void copyCode()}
                                >
                                    Copiar código
                                </Button>
                            </div>
                            {copyMessage && <p role="status">{copyMessage}</p>}
                            {players}
                        </details>
                    )}
                </div>
            ) : (
                <form
                    className="marbles-lobby__entry"
                    onSubmit={(event) => {
                        event.preventDefault()
                        if (canJoin)
                            void command(() => game.joinRoom(code, nickname))
                    }}
                >
                    <div className="marbles-lobby__field">
                        <label htmlFor="marbles-nickname">Seu apelido</label>
                        <input
                            id="marbles-nickname"
                            value={nickname}
                            maxLength={20}
                            autoComplete="off"
                            aria-describedby={
                                nicknameInvalid
                                    ? 'marbles-nickname-help marbles-nickname-error'
                                    : 'marbles-nickname-help'
                            }
                            aria-invalid={nicknameInvalid}
                            onChange={(event) =>
                                updateNickname(event.target.value)
                            }
                        />
                        <small id="marbles-nickname-help">
                            2 a 20 caracteres. Salvo neste navegador.
                        </small>
                        {nicknameInvalid && (
                            <small id="marbles-nickname-error" role="alert">
                                Use de 2 a 20 caracteres permitidos: letras,
                                números, espaços, ponto, hífen ou sublinhado.
                            </small>
                        )}
                    </div>
                    <div className="marbles-lobby__join">
                        <label htmlFor="marbles-room-code">
                            Código da sala
                        </label>
                        <input
                            id="marbles-room-code"
                            value={code}
                            autoComplete="off"
                            autoCapitalize="characters"
                            maxLength={20}
                            onChange={(event) => setCode(event.target.value)}
                        />
                        <Button
                            type="submit"
                            variant="secondary"
                            disabled={!canJoin}
                        >
                            Entrar na sala
                        </Button>
                    </div>
                </form>
            )}
        </section>
    )

    return (
        <>
            {lobby}
            {game.choosing && (
                <MarblesSetup
                    game={game}
                    createRoom={{
                        disabled: !canCreate,
                        onClick: () => {
                            void command(() => game.createRoom(nickname))
                        },
                    }}
                />
            )}
        </>
    )
}
