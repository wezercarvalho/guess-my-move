import { type Body } from '@guess-my-move/marbles'
import { describe, expect, it, vi } from 'vitest'

import {
    MARK_COLOR,
    MarbleGroundEffects,
    TRAIL_COLOR,
} from './marbleGroundEffects.js'

function body(x: number, speed: number, y = 200): Body {
    return { pos: { x, y }, vel: { x: speed, y: 0 }, radius: 14 }
}

function recorder() {
    const strokes: { width: number; alpha: number; color: string }[] = []
    const dust: string[] = []
    const context = {
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        arc: vi.fn<(x: number, y: number, radius: number) => void>(),
        lineWidth: 0,
        globalAlpha: 0,
        fillStyle: '',
        strokeStyle: '',
        stroke() {
            strokes.push({
                width: context.lineWidth,
                alpha: context.globalAlpha,
                color: context.strokeStyle,
            })
        },
        fill() {
            dust.push(context.fillStyle)
        },
    }
    return {
        context,
        canvas: context as unknown as CanvasRenderingContext2D,
        strokes,
        dust,
    }
}

describe('efeitos visuais da velocidade na terra', () => {
    it('varia largura, opacidade e duração entre trechos fracos, médios e fortes', () => {
        const effects = new MarbleGroundEffects()
        const { canvas, strokes: all } = recorder()
        for (const speed of [170, 500, 950])
            effects.trail({ x: 50, y: 200 }, body(62, speed), 0)
        effects.paint(canvas, 50)
        let strokes = all.filter(({ color }) => color === TRAIL_COLOR)
        expect(strokes).toHaveLength(3)
        expect(strokes[0].width).toBeLessThan(strokes[1].width)
        expect(strokes[1].width).toBeLessThan(strokes[2].width)
        expect(strokes[0].alpha).toBeLessThan(strokes[1].alpha)
        expect(strokes[1].alpha).toBeLessThan(strokes[2].alpha)
        all.length = 0
        effects.paint(canvas, 365)
        strokes = all.filter(({ color }) => color === TRAIL_COLOR)
        expect(strokes).toHaveLength(1)
        expect(strokes[0].width).toBeCloseTo(4.4545, 3)
        expect(effects.hasVisibleEffects(550)).toBe(false)
    })

    it('levanta poeira na origem de um tiro forte e ignora lançamento fraco ou salto', () => {
        const effects = new MarbleGroundEffects()
        const { canvas, dust, context } = recorder()
        effects.launch(body(100, 0), body(102, 400), 0)
        effects.launch(body(100, 0), body(300, 850), 0)
        expect(effects.hasVisibleEffects(0)).toBe(false)
        effects.launch(body(100, 0), body(105, 850), 0)
        effects.paint(canvas, 50)
        expect(dust).toEqual(Array.from({ length: 4 }, () => '#f0bf7b'))
        expect(context.arc.mock.calls.every(([x]) => x < 100)).toBe(true)
    })

    it('gera uma nuvem ao transferir velocidade entre bolitas próximas', () => {
        const effects = new MarbleGroundEffects()
        const { canvas, context, dust } = recorder()
        effects.impacts(
            [body(100, 800), body(148, 0)],
            [body(119, 0), body(162, 760)],
            10,
        )
        effects.paint(canvas, 35)
        expect(dust).toHaveLength(4)
        expect(
            context.arc.mock.calls.every(
                ([x, y]) => x >= 114 && x <= 145 && Math.abs(y - 200) < 12,
            ),
        ).toBe(true)
    })

    it('ignora bolitas apenas próximas, desaceleração normal e reposicionamento', () => {
        const effects = new MarbleGroundEffects()
        const before = [body(100, 800), body(148, 0)]
        effects.impacts(before, [body(120, 770), body(148, 0)], 20)
        effects.impacts(
            [before[0], body(148, 0, 260)],
            [body(120, 680), body(148, 0, 260)],
            20,
        )
        effects.impacts(before, [body(300, 0), body(162, 760)], 20)
        expect(effects.hasVisibleEffects(20)).toBe(false)
    })

    it('sinaliza um ressalto rápido junto à borda', () => {
        const effects = new MarbleGroundEffects()
        const { canvas, dust, context } = recorder()
        effects.impacts([body(18, -680)], [body(19, 545)], 10)
        effects.paint(canvas, 35)
        expect(dust).toHaveLength(4)
        expect(context.arc.mock.calls.every(([x]) => x > 14 && x < 30)).toBe(
            true,
        )
    })

    it('deixa um sulco permanente, mais marcado com mais velocidade, depois que o rastro some', () => {
        const effects = new MarbleGroundEffects()
        const { canvas, strokes } = recorder()
        effects.trail({ x: 50, y: 200 }, body(62, 170), 0)
        effects.trail({ x: 62, y: 200 }, body(74, 950), 16)
        expect(effects.hasVisibleEffects(60_000)).toBe(false)
        effects.paint(canvas, 60_000)
        expect(strokes.map(({ color }) => color)).toEqual([MARK_COLOR, MARK_COLOR])
        expect(strokes[0].width).toBeLessThan(strokes[1].width)
        expect(strokes[0].alpha).toBeLessThan(strokes[1].alpha)
    })

    it('desenha os sulcos por baixo do rastro passageiro', () => {
        const effects = new MarbleGroundEffects()
        const { canvas, strokes } = recorder()
        effects.trail({ x: 50, y: 200 }, body(62, 500), 0)
        effects.paint(canvas, 10)
        expect(strokes.map(({ color }) => color)).toEqual([MARK_COLOR, TRAIL_COLOR])
    })

    it('limpar o chão apaga os sulcos', () => {
        const effects = new MarbleGroundEffects()
        const { canvas, strokes } = recorder()
        effects.trail({ x: 50, y: 200 }, body(62, 500), 0)
        effects.clear()
        effects.paint(canvas, 10)
        expect(strokes).toEqual([])
    })

    it('guarda no máximo 1500 sulcos, descartando os mais antigos', () => {
        const effects = new MarbleGroundEffects()
        const { canvas, strokes, context } = recorder()
        for (let i = 0; i <= 1500; i++)
            effects.trail({ x: i, y: 200 }, body(i + 9, 500), 0)
        effects.paint(canvas, 60_000)
        expect(strokes).toHaveLength(1500)
        expect(context.moveTo.mock.calls[0]).toEqual([1, 201])
    })

    it('sulcos sozinhos não mantêm a animação viva', () => {
        const effects = new MarbleGroundEffects()
        effects.trail({ x: 50, y: 200 }, body(62, 500), 0)
        expect(effects.hasVisibleEffects(60_000)).toBe(false)
    })
})
