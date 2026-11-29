import { roomSlot } from '@guess-my-move/core'
import { io } from 'socket.io-client'
import { pilotRevision } from './pilotRelease.js'

/** Small transport boundary shared by both game clients; no game policy belongs here. */
export interface ClientSocket {
    readonly connected: boolean
    connect(): void
    disconnect(): void
    on(event: string, listener: (...args: unknown[]) => void): this
    off(event: string, listener: (...args: unknown[]) => void): this
    emit(event: string, payload: unknown, ack?: (value: unknown) => void): this
    routeRoom?(code: string | null, reconnect: boolean): void
}

export function pilotSocket(
    game: Parameters<typeof roomSlot>[0],
): ClientSocket {
    const socket = io(game === 'swing' ? '/swing' : '/', {
        transports: ['websocket'],
        autoConnect: false,
        reconnection: true,
        forceNew: true,
    })
    if (!pilotRevision) return socket

    let previous: ReturnType<typeof roomSlot>
    return Object.assign(socket, {
        routeRoom(code: string | null, reconnect: boolean) {
            const next = code ? roomSlot(game, code) : undefined
            if (next === previous) return
            previous = next
            // Somente o slot segue no handshake. O código e o token continuam nos eventos.
            socket.io.opts.query = next ? { slot: next } : {}
            if (reconnect && socket.active) socket.disconnect()
        },
    })
}
