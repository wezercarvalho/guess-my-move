import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Button, Panel } from '../design/index.js'
import { type CityCatalog } from './cityCatalog.js'
import { TRAINING_MAP } from './training.js'
import { SwingScreen } from './SwingScreen.js'
import { SwingPageHeading } from './SwingPageHeading.js'
import { SwingMultiplayerClient } from './multiplayerClient.js'
import { type SwingDeps } from './useSwingGame.js'

export function SwingOnline({
    catalog,
    onBack,
    deps,
    client: injected,
}: {
    catalog: CityCatalog
    onBack: () => void
    deps?: SwingDeps
    client?: SwingMultiplayerClient
}) {
    const [client] = useState(() => injected ?? new SwingMultiplayerClient())
    const view = useSyncExternalStore(client.subscribe, client.getSnapshot)
    const [nickname, setNickname] = useState('')
    const [code, setCode] = useState('')
    const [copyFeedback, setCopyFeedback] = useState('')
    const [city, setCity] = useState(TRAINING_MAP.id)
    const [prepared, setPrepared] = useState(false)
    const [preparationEpoch, setPreparationEpoch] = useState(0)
    const awaitingFreshRematch = useRef(false)
    const finishedRound = useRef(-1)
    const sentPreparation = useRef<string | null>(null)
    useEffect(() => {
        client.connect()
        return () => client.destroy()
    }, [client])
    const room = view.room
    const me = room?.players.find(
        (player) => player.id === view.access?.playerId,
    )
    const maps = [
        TRAINING_MAP,
        ...catalog.maps.filter((map) => map.id !== TRAINING_MAP.id),
    ]
    const map = maps.find((candidate) => candidate.id === room?.cityId)
    const connected = view.connection === 'connected'
    const busy = view.pending || !connected || view.stale
    const canCreate = !busy && nickname.trim().length >= 2
    const canJoin = canCreate && code.trim().length === 6

    async function copyRoomCode(roomCode: string) {
        try {
            await navigator.clipboard.writeText(roomCode)
            setCopyFeedback('Código copiado.')
        } catch {
            setCopyFeedback('Selecione o código para copiar.')
        }
    }
    useEffect(() => {
        if (
            room?.status === 'finished' &&
            finishedRound.current !== room.round
        ) {
            awaitingFreshRematch.current = true
            finishedRound.current = room.round
            setPrepared(false)
            setPreparationEpoch((value) => value + 1)
            sentPreparation.current = null
        }
    }, [room?.status, room?.round])
    useEffect(() => {
        if (!room || !me || busy) return
        if (!prepared) awaitingFreshRematch.current = false
        const desired = prepared
        const request = `${room.roomCode}:${room.round}:${room.status}:${desired}`
        if (sentPreparation.current === request) return
        if (room.status === 'waiting' && me.ready !== desired) {
            sentPreparation.current = request
            void client.ready(desired)
        } else if (
            room.status === 'finished' &&
            !awaitingFreshRematch.current &&
            prepared &&
            !me.rematchReady &&
            finishedRound.current === room.round
        ) {
            sentPreparation.current = request
            void client.rematch()
        }
    }, [room, me, busy, prepared, client])
    const exit = () => {
        client.leave()
        onBack()
    }
    const status =
        view.connection === 'connecting'
            ? 'Conectando à sala…'
            : !connected
              ? 'Conexão interrompida. Tentando reconectar à mesma sala…'
              : view.stale
                ? 'Aguardando atualização do servidor. A partida será retomada automaticamente.'
                : room?.status === 'paused'
                  ? 'Partida pausada. Aguardando a outra pessoa reconectar.'
                  : room?.status === 'finished'
                    ? 'Objetivos concluídos! Confirmem uma nova partida para continuar na mesma sala.'
                    : room?.status === 'playing'
                      ? 'Coletem juntos os sinais luminosos pela cidade.'
                      : 'A partida começa quando as duas pessoas estiverem prontas.'
    const feedback = (
        <Panel aria-label="Sala cooperativa" className="swing-online-feedback">
            <div className="swing-room-heading">
                <h2 className="swing-online-feedback__title">
                    {room?.status === 'finished'
                        ? 'Objetivos concluídos'
                        : 'Cooperativo online'}
                    {room && <span> · Sala {room.roomCode}</span>}
                </h2>
                <p
                    className="swing-online-feedback__status"
                    role="status"
                    aria-live="polite"
                >
                    {room || !connected
                        ? status
                        : 'Conectado. Crie ou entre em uma sala.'}
                </p>
            </div>
            {view.error && (
                <p className="swing-online-feedback__error" role="alert">
                    {view.error}
                </p>
            )}
            {view.connection === 'disconnected' && view.access && (
                <Button onClick={() => client.connect()}>Tentar retomar</Button>
            )}
            {room && (
                <>
                    <ul
                        className="swing-online-feedback__players"
                        aria-label="Jogadores na sala"
                    >
                        {room.players.map((player, index) => (
                            <li key={player.id}>
                                <span
                                    className="swing-room-player"
                                    data-player={index}
                                    aria-hidden="true"
                                >
                                    ●
                                </span>
                                <strong>
                                    {player.nickname}
                                    {player.id === me?.id ? ' (você)' : ''}
                                </strong>
                                <span className="swing-room-player-state">
                                    {!player.connected
                                        ? 'Desconectado'
                                        : room.status === 'finished'
                                          ? player.rematchReady
                                              ? 'Nova partida confirmada'
                                              : 'Aguardando confirmação'
                                          : player.ready
                                            ? 'Pronto'
                                            : 'Preparando'}
                                </span>
                            </li>
                        ))}
                        {room.players.length < 2 && (
                            <li>
                                <strong>Vaga disponível</strong>
                                <span className="swing-room-player-state">
                                    Aguardando entrada
                                </span>
                            </li>
                        )}
                    </ul>
                    {room.status !== 'waiting' && (
                        <p className="swing-online-feedback__progress">
                            Objetivos:{' '}
                            <strong>
                                {
                                    room.objectives.filter(
                                        (objective) =>
                                            objective.collectedBy !== null,
                                    ).length
                                }
                                /{room.objectives.length}
                            </strong>
                        </p>
                    )}
                    <div className="swing-room-actions">
                        {room.status === 'waiting' && (
                            <>
                                <Button
                                    variant={
                                        room.players.length < 2
                                            ? 'primary'
                                            : 'secondary'
                                    }
                                    onClick={() =>
                                        void copyRoomCode(room.roomCode)
                                    }
                                >
                                    Copiar código
                                </Button>
                                <Button
                                    variant={
                                        room.players.length < 2
                                            ? 'secondary'
                                            : 'primary'
                                    }
                                    disabled={busy || !me || !prepared}
                                    onClick={() =>
                                        void client.ready(!me?.ready)
                                    }
                                >
                                    {me?.ready
                                        ? 'Ainda não estou pronto'
                                        : 'Estou pronto'}
                                </Button>
                            </>
                        )}
                        {room.status === 'finished' && (
                            <Button
                                disabled={
                                    busy || !prepared || !!me?.rematchReady
                                }
                                onClick={() => void client.rematch()}
                            >
                                {me?.rematchReady
                                    ? 'Aguardando outra confirmação'
                                    : 'Nova partida'}
                            </Button>
                        )}
                        <Button variant="text" onClick={exit}>
                            Sair do cooperativo
                        </Button>
                    </div>
                    {copyFeedback && room.status === 'waiting' && (
                        <p className="swing-room-copy-feedback" role="status">
                            {copyFeedback}
                        </p>
                    )}
                </>
            )}
        </Panel>
    )
    if (room && view.access && map)
        return (
            <main className="app app-wide app-fill swing-online-session">
                {feedback}
                <SwingScreen
                    key={room.roomCode}
                    map={map}
                    online={client}
                    onPrepared={setPrepared}
                    preparationRound={preparationEpoch}
                    {...(deps ? { deps } : {})}
                />
            </main>
        )
    return (
        <main
            className="app app-wide swing-online-lobby"
            aria-labelledby="swing-online-title"
        >
            {!room ? (
                <>
                    <SwingPageHeading
                        id="swing-online-title"
                        title="Cooperativo online"
                        description="Crie uma sala ou entre pelo código de quem te convidou."
                    />
                    <Panel aria-label="Entrar pelo código">
                        <p
                            className="swing-online-feedback__status"
                            role="status"
                        >
                            {connected ? 'Conectado' : status}
                        </p>
                        {view.error && (
                            <p
                                className="swing-online-feedback__error"
                                role="alert"
                            >
                                {view.error}
                            </p>
                        )}
                        <form
                            className="swing-online-entry"
                            onSubmit={(event) => {
                                event.preventDefault()
                                if (canJoin) void client.join(code, nickname)
                            }}
                        >
                            <div className="swing-online-nickname">
                                <label htmlFor="swing-nickname">
                                    Seu apelido
                                </label>
                                <input
                                    id="swing-nickname"
                                    value={nickname}
                                    onChange={(event) =>
                                        setNickname(event.target.value)
                                    }
                                    minLength={2}
                                    maxLength={20}
                                    autoComplete="off"
                                    aria-describedby="swing-nickname-help"
                                />
                                <small id="swing-nickname-help">
                                    2 a 20 caracteres. Visível só na sala.
                                </small>
                            </div>
                            <div className="swing-online-join">
                                <label>
                                    Código da sala
                                    <input
                                        value={code}
                                        onChange={(event) =>
                                            setCode(
                                                event.target.value.toUpperCase(),
                                            )
                                        }
                                        maxLength={6}
                                        autoComplete="off"
                                        autoCapitalize="characters"
                                    />
                                </label>
                                <Button
                                    type="submit"
                                    variant="secondary"
                                    disabled={!canJoin}
                                >
                                    Entrar na sala
                                </Button>
                            </div>
                        </form>
                    </Panel>
                    <Panel aria-label="Criar uma sala">
                        <form
                            className="swing-online-create"
                            onSubmit={(event) => {
                                event.preventDefault()
                                if (canCreate)
                                    void client.create(city, nickname)
                            }}
                        >
                            <label>
                                Cidade
                                <select
                                    value={city}
                                    onChange={(event) =>
                                        setCity(event.target.value)
                                    }
                                >
                                    {maps.map((candidate) => (
                                        <option
                                            key={candidate.id}
                                            value={candidate.id}
                                        >
                                            {candidate.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <Button type="submit" disabled={!canCreate}>
                                Criar sala
                            </Button>
                        </form>
                    </Panel>
                    <div>
                        <Button variant="text" onClick={exit}>
                            ← Trocar modo
                        </Button>
                    </div>
                </>
            ) : (
                <>
                    <SwingPageHeading
                        id="swing-online-title"
                        title="Sala cooperativa"
                        description="Confira o estado da conexão."
                    />
                    {feedback}
                    <p role="alert">
                        Esta cidade não está disponível nesta versão. Saia da
                        sala e atualize o aplicativo.
                    </p>
                </>
            )}
        </main>
    )
}
