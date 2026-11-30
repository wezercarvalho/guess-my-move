export type RoomSlot = 'blue' | 'green'
type RoomGame = 'marbles' | 'swing'

const alphabets = {
    marbles: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
    swing: '0123456789ABCDEF',
}

export function roomCodeAlphabet(game: RoomGame, slot?: RoomSlot): string {
    const alphabet = alphabets[game]
    const middle = alphabet.length / 2
    if (slot === 'blue') return alphabet.slice(0, middle)
    if (slot === 'green') return alphabet.slice(middle)
    return alphabet
}

export function roomSlot(game: RoomGame, code: string): RoomSlot | undefined {
    const alphabet = alphabets[game]
    if (
        code.length !== 6 ||
        code.split('').some((char) => !alphabet.includes(char))
    )
        return undefined

    return roomCodeAlphabet(game, 'blue').includes(code.charAt(0))
        ? 'blue'
        : 'green'
}
