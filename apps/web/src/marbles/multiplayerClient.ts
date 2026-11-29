import {
    ensurePilotRelease,
    pilotRevision,
    releaseUnavailable,
} from '../realtime/pilotRelease.js'
import { pilotSocket, type ClientSocket } from '../realtime/clientSocket.js'
export type { ClientSocket } from '../realtime/clientSocket.js'
import {
    CLIENT_EVENTS,
    SERVER_EVENTS,
    type ModeId,
    type ProtocolError,
    type RoomAccess,
    type RoomState,
    type Vec,
    normalizeRoomCode,
    protocolErrorSchema,
    roomAccessSchema,
    roomStateSchema,
} from '@guess-my-move/marbles'

export const MULTIPLAYER_STORAGE_KEY = 'guess-my-move:marbles-room'
const SEQUENCE_STORAGE_KEY = `${MULTIPLAYER_STORAGE_KEY}:next-seq`
const ACK_TIMEOUT_MS = 5000

export type MultiplayerConnection =
    'idle' | 'connecting' | 'connected' | 'disconnected'

export interface MultiplayerSnapshot {
    connection: MultiplayerConnection
    access: RoomAccess | null
    room: RoomState | null
    error: ProtocolError | null
}

export interface MultiplayerStore {
    subscribe: (listener: () => void) => () => void
    getSnapshot: () => MultiplayerSnapshot
    connect(): Promise<void>
    createRoom(modeId: ModeId, nickname?: string): Promise<boolean>
    joinRoom(roomCode: string, nickname?: string): Promise<boolean>
    setReady(ready: boolean): Promise<boolean>
    setRematchReady(ready: boolean): Promise<boolean>
    sendShot(velocity: Vec): Promise<boolean>
    leave(): Promise<void>
    destroy(): void
}

interface CommandAck {
    ok: boolean
    access?: unknown
    error?: unknown
}

export interface MultiplayerClientOptions {
    socket?: ClientSocket
    storage?: Storage | null
}

const connectionError: ProtocolError = {
    code: 'INTERNAL_ERROR',
    message: 'Não foi possível conectar ao servidor.',
}

/** Conexão multiplayer sem React; todos os dados recebidos são validados. */
export class MultiplayerClient {
    private readonly socket: ClientSocket
    private readonly storage: Storage | null
    private readonly listeners = new Set<() => void>()
    private nextSeq = 1
    private resumePromise: Promise<void> | null = null
    private listening = false
    private roomGeneration = 0
    private destroyed = false
    private entry: {
        generation: number
        roomCode: string | null
        state: RoomState | null
    } | null = null
    private readonly pendingCommands = new Set<() => void>()
    private readonly pendingConnections = new Set<() => void>()
    private invalidate(): void {
        this.roomGeneration++
        this.entry = null
        for (const cancel of this.pendingCommands) cancel()
        for (const cancel of this.pendingConnections) cancel()
    }
    private snapshot: MultiplayerSnapshot = {
        connection: 'idle',
        access: null,
        room: null,
        error: null,
    }

    private readonly onConnect = () => {
        const generation = this.roomGeneration
        const resuming = this.snapshot.access !== null
        this.patch({
            connection: resuming ? 'connecting' : 'connected',
            error: null,
        })
        this.resumePromise = this.resumeSaved().then((confirmed) => {
            if (generation === this.roomGeneration && this.socket.connected)
                this.patch({
                    connection: confirmed ? 'connected' : 'disconnected',
                })
        })
    }

    private readonly onDisconnect = () => {
        this.invalidate()
        this.patch({
            connection: 'disconnected',
            room: this.snapshot.access ? this.snapshot.room : null,
        })
    }

    private readonly onConnectError = () => {
        this.patch({ connection: 'disconnected', error: connectionError })
    }

    private readonly onState = (value: unknown) => {
        const parsed = roomStateSchema.safeParse(value)
        if (!parsed.success || !this.socket.connected) return
        const room = parsed.data
        if (!this.snapshot.access) {
            const entry = this.entry
            if (
                !entry ||
                entry.generation !== this.roomGeneration ||
                (entry.roomCode && entry.roomCode !== room.roomCode)
            )
                return
            if (
                !entry.state ||
                entry.state.roomCode !== room.roomCode ||
                room.version >= entry.state.version
            )
                entry.state = room
            return
        }
        if (room.roomCode !== this.snapshot.access.roomCode) return
        if (
            this.snapshot.room?.roomCode === parsed.data.roomCode &&
            parsed.data.version < this.snapshot.room.version
        )
            return
        this.patch({ room: parsed.data, error: null })
    }

    private readonly onProtocolError = (value: unknown) => {
        const parsed = protocolErrorSchema.safeParse(value)
        if (!parsed.success) return
        const clear =
            parsed.data.code === 'ROOM_NOT_FOUND' ||
            parsed.data.code === 'RESUME_DENIED'
        if (clear) this.clearAccess()
        this.patch({
            error: parsed.data,
            ...(clear ? { access: null, room: null } : {}),
        })
    }

    constructor(options: MultiplayerClientOptions = {}) {
        this.socket = options.socket ?? pilotSocket('marbles')
        let storage: Storage | null = options.storage ?? null
        if (options.storage === undefined) {
            try {
                storage = window.sessionStorage
            } catch {
                /* A sala funciona sem persistência. */
            }
        }
        this.storage = storage
        this.snapshot = { ...this.snapshot, access: this.readAccess() }
        this.socket.routeRoom?.(this.snapshot.access?.roomCode ?? null, false)
        this.listen()
    }

    private listen(): void {
        if (this.listening) return
        this.listening = true
        this.socket.on('connect', this.onConnect)
        this.socket.on('disconnect', this.onDisconnect)
        this.socket.on('connect_error', this.onConnectError)
        this.socket.on(SERVER_EVENTS.state, this.onState)
        this.socket.on(SERVER_EVENTS.error, this.onProtocolError)
    }

    readonly subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }

    readonly getSnapshot = (): MultiplayerSnapshot => this.snapshot

    async connect(): Promise<void> {
        this.destroyed = false
        this.listen()
        if (this.socket.connected) {
            await this.resumePromise
            return
        }
        this.patch({ connection: 'connecting', error: null })
        await new Promise<void>((resolve, reject) => {
            const connected = () => {
                cleanup()
                resolve()
            }
            const failed = () => {
                cleanup()
                reject(new Error(connectionError.message))
            }
            const cancel = () => {
                cleanup()
                resolve()
            }
            const cleanup = () => {
                this.pendingConnections.delete(cancel)
                this.socket.off('connect', connected)
                this.socket.off('connect_error', failed)
            }
            this.pendingConnections.add(cancel)
            this.socket.on('connect', connected)
            this.socket.on('connect_error', failed)
            this.socket.connect()
        }).catch(() => undefined)
        await this.resumePromise
    }

    async createRoom(modeId: ModeId, nickname?: string): Promise<boolean> {
        if (this.snapshot.access || this.entry || this.destroyed) return false
        if (pilotRevision) {
            const generation = this.roomGeneration
            const release = await ensurePilotRelease(
                () =>
                    generation === this.roomGeneration && !this.snapshot.access,
            )
            if (generation !== this.roomGeneration) return false
            if (release !== 'ready') {
                if (release === 'unavailable')
                    this.patch({
                        error: {
                            code: 'INTERNAL_ERROR',
                            message: releaseUnavailable,
                        },
                    })
                return false
            }
        }
        return this.enter(
            CLIENT_EVENTS.create,
            {
                modeId,
                ...(nickname === undefined ? {} : { nickname }),
            },
            null,
        )
    }

    joinRoom(roomCode: string, nickname?: string): Promise<boolean> {
        const code = normalizeRoomCode(roomCode)
        return this.enter(
            CLIENT_EVENTS.join,
            {
                roomCode: code,
                ...(nickname === undefined ? {} : { nickname }),
            },
            code,
        )
    }

    private async enter(
        event: string,
        payload: unknown,
        roomCode: string | null,
    ): Promise<boolean> {
        if (this.entry || this.snapshot.access) return false
        this.socket.routeRoom?.(roomCode, true)
        const generation = ++this.roomGeneration
        this.entry = { generation, roomCode, state: null }
        await this.connect()
        if (generation !== this.roomGeneration) return false
        if (this.snapshot.access) {
            this.entry = null
            return false
        }
        const ack = await this.emitAck(event, payload)
        if (generation !== this.roomGeneration) return false
        const accepted = this.acceptAccess(ack)
        this.entry = null
        if (!accepted) {
            this.patch({ room: null })
            const error = protocolErrorSchema.safeParse(ack.error)
            if (
                ack.ok ||
                !error.success ||
                error.data.code === 'INTERNAL_ERROR'
            ) {
                // The server may have bound a slot before its ACK was lost. Never repeat create.
                if (this.socket.connected)
                    this.socket.emit(CLIENT_EVENTS.leave, {})
                this.socket.disconnect()
                this.patch({ error: connectionError })
            }
        }
        return accepted
    }

    async setReady(ready: boolean): Promise<boolean> {
        if (!this.snapshot.access) return false
        return this.action(CLIENT_EVENTS.ready, { ready })
    }

    async setRematchReady(ready: boolean): Promise<boolean> {
        if (
            !this.snapshot.access ||
            this.snapshot.connection !== 'connected' ||
            this.snapshot.room?.status !== 'finished'
        )
            return false
        return this.action(CLIENT_EVENTS.rematch, {
            ready,
            matchNumber: this.snapshot.room.matchNumber ?? 1,
        })
    }

    async sendShot(velocity: Vec): Promise<boolean> {
        if (
            this.destroyed ||
            !this.snapshot.access ||
            this.snapshot.connection !== 'connected'
        )
            return false
        const seq = this.nextSeq++
        this.writeStorage(SEQUENCE_STORAGE_KEY, String(this.nextSeq))
        return this.action(CLIENT_EVENTS.shot, {
            seq,
            velocity,
            matchNumber: this.snapshot.room?.matchNumber ?? 1,
        })
    }

    async leave(): Promise<void> {
        this.invalidate()
        const generation = this.roomGeneration
        this.clearAccess()
        this.nextSeq = 1
        this.patch({
            access: null,
            room: null,
            error: null,
            connection: this.socket.connected ? 'connected' : 'disconnected',
        })
        if (this.socket.connected) {
            const ack = await this.emitAck(CLIENT_EVENTS.leave, {})
            if (generation === this.roomGeneration && !ack.ok)
                this.socket.disconnect()
        }
    }

    destroy(): void {
        this.invalidate()
        this.destroyed = true
        this.socket.off('connect', this.onConnect)
        this.socket.off('disconnect', this.onDisconnect)
        this.socket.off('connect_error', this.onConnectError)
        this.socket.off(SERVER_EVENTS.state, this.onState)
        this.socket.off(SERVER_EVENTS.error, this.onProtocolError)
        this.socket.disconnect()
        this.listening = false
    }

    private async resumeSaved(): Promise<boolean> {
        const generation = this.roomGeneration
        const saved = this.snapshot.access ?? this.readAccess()
        if (!saved) return true
        let ack: CommandAck = { ok: false, error: connectionError }
        for (let count = 0; count < 3; count++) {
            if (count > 0) await this.pauseRetry()
            if (generation !== this.roomGeneration || this.destroyed)
                return false
            ack = await this.emitAck(CLIENT_EVENTS.resume, {
                roomCode: saved.roomCode,
                resumeToken: saved.resumeToken,
            })
            if (generation !== this.roomGeneration) return false
            if (ack.ok) return this.acceptAccess(ack, true)
            if (ack.error !== connectionError) {
                this.acceptAck(ack)
                return this.snapshot.access === null
            }
        }
        this.patch({ error: connectionError })
        return false
    }
    private pauseRetry(): Promise<void> {
        return new Promise((resolve) => {
            const finish = () => {
                clearTimeout(timer)
                this.pendingCommands.delete(finish)
                resolve()
            }
            const timer = setTimeout(finish, 500)
            this.pendingCommands.add(finish)
        })
    }

    private acceptAccess(ack: CommandAck, resuming = false): boolean {
        if (!ack.ok) return this.acceptAck(ack)
        const parsed = roomAccessSchema.safeParse(ack.access)
        if (!parsed.success) {
            this.patch({ error: connectionError })
            return false
        }
        this.socket.routeRoom?.(parsed.data.roomCode, false)
        this.writeStorage(MULTIPLAYER_STORAGE_KEY, JSON.stringify(parsed.data))
        const savedSeq = Number(this.readStorage(SEQUENCE_STORAGE_KEY))
        this.nextSeq = resuming
            ? Math.max(
                  this.nextSeq,
                  Number.isSafeInteger(savedSeq) && savedSeq > 0 ? savedSeq : 1,
              )
            : 1
        this.writeStorage(SEQUENCE_STORAGE_KEY, String(this.nextSeq))
        const provisional = this.entry?.state
        this.patch({
            access: parsed.data,
            room:
                provisional?.roomCode === parsed.data.roomCode
                    ? provisional
                    : this.snapshot.room?.roomCode === parsed.data.roomCode
                      ? this.snapshot.room
                      : null,
            error: null,
        })
        return true
    }

    private async action(event: string, payload: unknown): Promise<boolean> {
        if (this.destroyed) return false
        const generation = this.roomGeneration
        const ack = await this.emitAck(event, payload)
        return generation === this.roomGeneration && this.acceptAck(ack)
    }
    private acceptAck(ack: CommandAck): boolean {
        if (ack.ok) {
            this.patch({ error: null })
            return true
        }
        this.onProtocolError(ack.error)
        return false
    }

    private emitAck(event: string, payload: unknown): Promise<CommandAck> {
        if (!this.socket.connected || this.destroyed)
            return Promise.resolve({ ok: false, error: connectionError })
        return new Promise((resolve) => {
            const finish = (ack: CommandAck) => {
                clearTimeout(timer)
                this.pendingCommands.delete(cancel)
                resolve(ack)
            }
            const cancel = () => finish({ ok: false, error: connectionError })
            const timer = setTimeout(cancel, ACK_TIMEOUT_MS)
            this.pendingCommands.add(cancel)
            this.socket.emit(event, payload, (value: unknown) => {
                if (!this.pendingCommands.has(cancel)) return
                if (
                    !value ||
                    typeof value !== 'object' ||
                    !('ok' in value) ||
                    typeof value.ok !== 'boolean'
                ) {
                    finish({ ok: false, error: connectionError })
                    return
                }
                finish(value as CommandAck)
            })
        })
    }

    private readAccess(): RoomAccess | null {
        const raw = this.readStorage(MULTIPLAYER_STORAGE_KEY)
        if (!raw) return null
        try {
            const parsed = roomAccessSchema.safeParse(
                JSON.parse(raw) as unknown,
            )
            if (parsed.success) return parsed.data
        } catch {
            // Entrada corrompida é descartada abaixo.
        }
        this.clearAccess()
        return null
    }

    private clearAccess(): void {
        this.writeStorage(MULTIPLAYER_STORAGE_KEY, null)
        this.writeStorage(SEQUENCE_STORAGE_KEY, null)
    }

    private readStorage(key: string): string | null {
        try {
            return this.storage?.getItem(key) ?? null
        } catch {
            return null
        }
    }

    private writeStorage(key: string, value: string | null): void {
        try {
            if (value === null) this.storage?.removeItem(key)
            else this.storage?.setItem(key, value)
        } catch {
            /* Armazenamento bloqueado não impede jogar nesta aba. */
        }
    }

    private patch(patch: Partial<MultiplayerSnapshot>): void {
        if (this.destroyed) return
        this.snapshot = { ...this.snapshot, ...patch }
        for (const listener of this.listeners) listener()
    }
}
