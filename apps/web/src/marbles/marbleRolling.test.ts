import { type Body } from '@guess-my-move/marbles'
import { describe, expect, it, vi } from 'vitest'

import { MarbleRolling } from './marbleRolling.js'

function body(x: number, y = 100): Body {
    return { pos: { x, y }, radius: 14, vel: { x: 200, y: 0 } }
}

describe('contato visual com a terra', () => {
    it('gera marcas só ao percorrer o chão durante uma jogada e expira o rastro', () => {
        const rolling = new MarbleRolling()
        const from = body(50)
        rolling.observe('rodada 1', [from], false, 0)
        rolling.observe('rodada 1', [body(52)], true, 15)
        expect(rolling.hasContacts(15)).toBe(false)
        rolling.observe('rodada 1', [body(64)], true, 30)
        expect(rolling.hasContacts(30)).toBe(true)
        const ctx = {
            save: vi.fn(),
            restore: vi.fn(),
            beginPath: vi.fn(),
            arc: vi.fn(),
            moveTo: vi.fn(),
            lineTo: vi.fn(),
            stroke: vi.fn(),
            fill: vi.fn(),
        }
        rolling.paintContacts(ctx as unknown as CanvasRenderingContext2D, 90)
        expect(ctx.moveTo).toHaveBeenCalledWith(50, 101)
        expect(ctx.lineTo).toHaveBeenCalledWith(64, 101)
        expect(ctx.fill).toHaveBeenCalledOnce()
        expect(rolling.hasContacts(500)).toBe(false)
        expect(from.pos).toEqual({ x: 50, y: 100 })
    })

    it('não cria marcas ao trocar de rodada, recolocar a bolita ou corrigir grandes saltos', () => {
        const rolling = new MarbleRolling()
        rolling.observe('rodada 1', [body(50)], true, 0)
        rolling.observe('rodada 1', [body(250)], true, 15)
        expect(rolling.hasContacts(15)).toBe(false)
        rolling.observe('rodada 1', [body(270)], false, 30)
        expect(rolling.hasContacts(30)).toBe(true)
        rolling.observe('rodada 2', [body(50)], false, 45)
        rolling.observe('rodada 2', [body(200)], false, 65)
        expect(rolling.hasContacts(65)).toBe(false)
        const source = document.createElement('img')
        expect(rolling.frame(0, source)).toBe(source)
    })

    it('mantém o sulco no chão durante a rodada e o apaga ao trocar de rodada', () => {
        const rolling = new MarbleRolling()
        const paint = () => {
            const ctx = {
                save: vi.fn(),
                restore: vi.fn(),
                beginPath: vi.fn(),
                arc: vi.fn(),
                moveTo: vi.fn(),
                lineTo: vi.fn(),
                stroke: vi.fn(),
                fill: vi.fn(),
            }
            rolling.paintContacts(ctx as unknown as CanvasRenderingContext2D, 60_000)
            return ctx
        }
        rolling.observe('rodada 1', [body(50)], false, 0)
        rolling.observe('rodada 1', [body(64)], true, 15)
        rolling.observe('rodada 1', [body(64)], false, 30)
        expect(rolling.hasContacts(60_000)).toBe(false)
        const kept = paint()
        expect(kept.moveTo).toHaveBeenCalledWith(50, 101)
        expect(kept.lineTo).toHaveBeenCalledWith(64, 101)
        rolling.observe('rodada 2', [body(50)], false, 60_000)
        expect(paint().stroke).not.toHaveBeenCalled()
    })

    it('deixa o rastro desaparecer naturalmente quando muda o dono do tiro', () => {
        const rolling = new MarbleRolling()
        rolling.observe('rodada 1', [body(50)], false, 0, 'player')
        rolling.observe('rodada 1', [body(70)], true, 20, 'player')
        rolling.observe('rodada 1', [body(90)], false, 30, 'opponent')
        expect(rolling.hasContacts(90)).toBe(true)
        expect(rolling.hasContacts(500)).toBe(false)
    })

    it('atualiza a textura da esfera com o deslocamento e reaproveita o quadro quando ela para', () => {
        const size = 36
        const pixels = new Uint8ClampedArray(size * size * 4)
        for (let i = 0; i < size * size; i++) {
            pixels[i * 4] = (i % size) * 7
            pixels[i * 4 + 3] = 255
        }
        const putImageData =
            vi.fn<(image: ImageData, x: number, y: number) => void>()
        const context = {
            clearRect: vi.fn(),
            drawImage: vi.fn(),
            getImageData: () => ({ data: pixels }),
            createImageData: () => ({
                data: new Uint8ClampedArray(pixels.length),
            }),
            putImageData,
        }
        const contextSpy = vi
            .spyOn(HTMLCanvasElement.prototype, 'getContext')
            .mockReturnValue(context as unknown as CanvasRenderingContext2D)
        try {
            const rolling = new MarbleRolling()
            const source = document.createElement('img')
            rolling.observe('rodada 1', [body(50)], false, 0)
            rolling.observe('rodada 1', [body(62)], true, 15)
            const first = rolling.frame(0, source)
            expect(first).toBeInstanceOf(HTMLCanvasElement)
            expect(putImageData).toHaveBeenCalledOnce()
            rolling.observe('rodada 1', [body(78, 105)], true, 35)
            expect(rolling.frame(0, source)).toBe(first)
            expect(putImageData).toHaveBeenCalledTimes(2)
            expect(putImageData.mock.calls[0][0].data).not.toEqual(
                putImageData.mock.calls[1][0].data,
            )
            rolling.observe('rodada 1', [body(78, 105)], false, 55)
            expect(rolling.frame(0, source)).toBe(first)
            expect(putImageData).toHaveBeenCalledTimes(2)
        } finally {
            contextSpy.mockRestore()
        }
    })
})
