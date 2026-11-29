import { describe, expect, it } from 'vitest'
import { roomCodeAlphabet, roomSlot } from '../src/room-routing.js'

describe('roteamento de salas entre slots', () => {
    it.each(['marbles', 'swing'] as const)(
        'particiona o alfabeto de %s sem mudar seu formato',
        (game) => {
            const sample = roomCodeAlphabet(game)
            const blue = roomCodeAlphabet(game, 'blue')
            const green = roomCodeAlphabet(game, 'green')
            expect(blue.length).toBe(sample.length / 2)
            expect(green.length).toBe(sample.length / 2)
            expect([...new Set((blue + green).split(''))].sort()).toEqual(
                sample.split('').sort(),
            )
            for (const char of blue)
                expect(roomSlot(game, char.repeat(6))).toBe('blue')
            for (const char of green)
                expect(roomSlot(game, char.repeat(6))).toBe('green')
            expect(roomSlot(game, 'invalid')).toBeUndefined()
        },
    )
})
