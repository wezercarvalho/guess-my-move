import { randomInt } from 'node:crypto'
import { roomCodeAlphabet, type RoomSlot } from '@guess-my-move/core'

export function deploymentRoomCode(
    game: Parameters<typeof roomCodeAlphabet>[0],
    slot: RoomSlot,
) {
    const first = roomCodeAlphabet(game, slot)
    const rest = roomCodeAlphabet(game)
    return () =>
        first.charAt(randomInt(first.length)) +
        Array.from({ length: 5 }, () =>
            rest.charAt(randomInt(rest.length)),
        ).join('')
}
