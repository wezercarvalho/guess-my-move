import { type Body, type FieldDecor } from '@guess-my-move/marbles'
import { describe, expect, it, vi } from 'vitest'

import { type FieldDraw, drawField } from './fieldView.js'

/** Contexto 2D falso que só registra as chamadas de desenho. */
function stubCanvas() {
    const calls: string[] = []
    const record = (name: string) =>
        vi.fn(() => {
            calls.push(name)
        })
    const gradient = { addColorStop: vi.fn() }
    const context = {
        clearRect: record('clearRect'),
        drawImage: record('drawImage'),
        fillRect: record('fillRect'),
        strokeRect: record('strokeRect'),
        beginPath: record('beginPath'),
        arc: record('arc'),
        fill: record('fill'),
        stroke: record('stroke'),
        moveTo: record('moveTo'),
        lineTo: record('lineTo'),
        closePath: record('closePath'),
        setLineDash: record('setLineDash'),
        createRadialGradient: vi.fn(() => gradient),
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 0,
        lineCap: '',
    }
    const canvas = { getContext: vi.fn(() => context), width: 800, height: 600 }
    return { canvas: canvas as unknown as HTMLCanvasElement, context, calls }
}

const body = (x: number, y: number, radius = 14): Body => ({
    pos: { x, y },
    vel: { x: 0, y: 0 },
    radius,
})

const base: FieldDraw = {
    field: [body(150, 300), body(550, 300)],
    decor: null,
    aim: null,
    hand: null,
}

describe('drawField', () => {
    it('não faz nada quando o canvas não tem contexto 2D', () => {
        const canvas = {
            getContext: () => null,
        } as unknown as HTMLCanvasElement
        expect(() => {
            drawField(canvas, base)
        }).not.toThrow()
    })

    it('limpa e pinta o terreno', () => {
        const { canvas, calls } = stubCanvas()
        drawField(canvas, base)
        expect(calls[0]).toBe('clearRect')
        expect(calls).toContain('fillRect')
    })

    it('desenha a bolinha de tiro e as demais nas posições do campo', () => {
        const { canvas, context } = stubCanvas()
        drawField(canvas, base)
        const centers = (context.arc.mock.calls as unknown as number[][]).map(
            ([x, y, r]) => [x, y, r],
        )
        expect(centers).toContainEqual([150, 300, 14])
        expect(centers).toContainEqual([550, 300, 14])
    })

    it('aplica o estilo ao jogador local na Cova online sem alterar o raio físico', () => {
        const { canvas, context } = stubCanvas()
        const ground = document.createElement('img')
        const shadow = document.createElement('canvas')
        const iron = document.createElement('img')
        const opponent = document.createElement('img')
        opponent.id = 'opponent'
        const target = document.createElement('img')
        drawField(
            canvas,
            { ...base, shooterOwner: 'opponent', ownRole: 'opponent' },
            {
                style: 'iron',
                art: {
                    ground,
                    shadow,
                    marbles: {
                        glass: opponent,
                        milk: iron,
                        'cat-eye': iron,
                        iron,
                        target,
                        opponent,
                    },
                },
            },
        )
        expect(context.drawImage).not.toHaveBeenCalledWith(
            ground,
            0,
            0,
            800,
            600,
        )
        expect(context.fillRect).not.toHaveBeenCalled()
        expect(context.drawImage).toHaveBeenCalledWith(iron, 136, 286, 28, 28)
        expect(context.drawImage).toHaveBeenCalledWith(target, 536, 286, 28, 28)
        expect(context.drawImage).not.toHaveBeenCalledWith(
            opponent,
            136,
            286,
            28,
            28,
        )
    })

    it('sem mira, não desenha elástico nem seta', () => {
        const { canvas, context } = stubCanvas()
        drawField(canvas, base)
        expect(context.lineTo).not.toHaveBeenCalled()
    })

    it('durante a mira da pinça, desenha o elástico, o cursor da pinça e a seta de previsão', () => {
        const { canvas, context } = stubCanvas()
        drawField(canvas, {
            ...base,
            aim: {
                kind: 'pinch',
                pinch: { x: 50, y: 300 },
                shot: { velocity: { x: 500, y: 0 }, power: 0.45 },
            },
        })
        const arcs = (context.arc.mock.calls as unknown as number[][]).map(
            ([x, y]) => [x, y],
        )
        expect(arcs).toContainEqual([50, 300])
        expect(context.lineTo).toHaveBeenCalled()
        expect(
            (context.lineTo.mock.calls as unknown as number[][]).length,
        ).toBeGreaterThanOrEqual(2)
    })

    it('desenha o cursor da mão na posição da pinça, mesmo sem mira', () => {
        const { canvas, context } = stubCanvas()
        drawField(canvas, {
            ...base,
            hand: { point: { x: 320, y: 210 }, closed: false },
        })
        const arcs = (context.arc.mock.calls as unknown as number[][]).map(
            ([x, y]) => [x, y],
        )
        expect(arcs).toContainEqual([320, 210])
    })

    it('a pinça fechada é preenchida e a aberta é só um anel', () => {
        const opened = stubCanvas()
        const closedHand = stubCanvas()
        drawField(opened.canvas, {
            ...base,
            hand: { point: { x: 320, y: 210 }, closed: false },
        })
        drawField(closedHand.canvas, {
            ...base,
            hand: { point: { x: 320, y: 210 }, closed: true },
        })
        expect(closedHand.context.fill.mock.calls.length).toBe(
            opened.context.fill.mock.calls.length + 1,
        )
    })

    it('nas duas mãos, desenha a seta na direção apontada, maior com mais força, sem elástico da pinça', () => {
        const tipFor = (power: number) => {
            const { canvas, context } = stubCanvas()
            drawField(canvas, {
                ...base,
                aim: { kind: 'twoHand', direction: { x: 0, y: -1 }, power },
            })
            const lines = context.lineTo.mock.calls as unknown as number[][]
            // Haste e as duas pontas da seta.
            expect(lines.length).toBe(3)
            expect(context.arc).not.toHaveBeenCalledWith(150, 300, 9, 0, Math.PI * 2)
            return lines[1]
        }
        const weak = tipFor(0.1)
        const strong = tipFor(0.9)
        expect(weak[0]).toBeCloseTo(150, 6)
        expect(weak[1]).toBeLessThan(300)
        expect(strong[1]).toBeLessThan(weak[1])
    })

    it('nas duas mãos sem direção apontada, não desenha seta', () => {
        const { canvas, context } = stubCanvas()
        drawField(canvas, {
            ...base,
            aim: { kind: 'twoHand', direction: null, power: 0.8 },
        })
        expect(context.lineTo).not.toHaveBeenCalled()
    })

    it('desenha o círculo do modo Triângulo quando há decoração de círculo', () => {
        const { canvas, context } = stubCanvas()
        const decor: FieldDecor = { circle: { x: 560, y: 300, radius: 120 } }
        drawField(canvas, { ...base, field: [body(90, 300)], decor })
        const arcs = (context.arc.mock.calls as unknown as number[][]).map(
            ([x, y, r]) => [x, y, r],
        )
        expect(arcs).toContainEqual([560, 300, 120])
    })

    it('desenha as três covas do modo Cova e destaca a ativa com traço mais grosso', () => {
        const { canvas, context } = stubCanvas()
        const decor: FieldDecor = {
            holes: {
                positions: [
                    { x: 300, y: 300 },
                    { x: 520, y: 180 },
                    { x: 680, y: 420 },
                ],
                radius: 22,
                active: 1,
            },
        }
        drawField(canvas, { ...base, field: [body(90, 300)], decor })
        const arcs = (context.arc.mock.calls as unknown as number[][]).map(
            ([x, y, r]) => [x, y, r],
        )
        expect(arcs).toContainEqual([300, 300, 22])
        expect(arcs).toContainEqual([520, 180, 22])
        expect(arcs).toContainEqual([680, 420, 22])
    })

    describe('cor por dono', () => {
        /** Cores usadas nos degradês das bolinhas, na ordem de desenho (a do meio de cada degradê). */
        function colors(draw: FieldDraw): string[] {
            const { canvas, context } = stubCanvas()
            drawField(canvas, draw)
            const gradient = context.createRadialGradient.mock.results[0]
                ?.value as {
                addColorStop: ReturnType<typeof vi.fn>
            }
            return (
                gradient.addColorStop.mock.calls as unknown as [
                    number,
                    string,
                ][]
            )
                .filter(([offset]) => offset === 0.35)
                .map(([, color]) => color)
        }

        it('a bolinha de tiro local é azul e a do adversário é vermelha para os dois papéis', () => {
            const player = colors({ ...base, shooterOwner: 'player' })
            const bot = colors({ ...base, shooterOwner: 'opponent' })
            expect(player[0]).toBe('#3b82f6')
            expect(bot[0]).toBe('#ef4444')
            expect(
                colors({
                    ...base,
                    ownRole: 'opponent',
                    shooterOwner: 'opponent',
                })[0],
            ).toBe('#3b82f6')
            expect(
                colors({
                    ...base,
                    ownRole: 'opponent',
                    shooterOwner: 'player',
                })[0],
            ).toBe('#ef4444')
        })

        it('sem dono informado, a bolinha de tiro é a do jogador', () => {
            expect(colors(base)[0]).toBe('#3b82f6')
        })

        it('desenha a bolinha parada do outro competidor na cor do dono', () => {
            const { canvas, context } = stubCanvas()
            const decor: FieldDecor = {
                resting: [
                    { pos: { x: 222, y: 333 }, radius: 14, owner: 'opponent' },
                ],
            }
            drawField(canvas, {
                ...base,
                field: [body(90, 300)],
                decor,
                shooterOwner: 'player',
            })
            const arcs = (context.arc.mock.calls as unknown as number[][]).map(
                ([x, y, r]) => [x, y, r],
            )
            expect(arcs).toContainEqual([222, 333, 14])
            expect(arcs).toContainEqual([90, 300, 14])
        })
    })
})

describe('drawField: intenção e distinção do adversário', () => {
    it('desenha a seta da intenção mesmo sem mira local', () => {
        const { canvas, context } = stubCanvas()
        drawField(canvas, {
            ...base,
            opponentIntent: { velocity: { x: 600, y: 0 }, power: 0.5 },
        })
        expect(context.lineTo).toHaveBeenCalled()
    })

    it('desenha a bolita adversária sem o anel de autoria', () => {
        const { canvas, context } = stubCanvas()
        drawField(canvas, { ...base, shooterOwner: 'opponent' })
        const arcs = (context.arc.mock.calls as unknown as number[][]).map(
            ([x, y, r]) => [x, y, r],
        )
        expect(arcs).toContainEqual([150, 300, 14])
        expect(arcs).not.toContainEqual([150, 300, 19])
        expect(context.setLineDash).not.toHaveBeenCalledWith([4, 4])
    })
})
