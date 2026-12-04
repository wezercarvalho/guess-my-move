import midtown from '../../public/swing/midtown.json?raw'
import { type City } from '@guess-my-move/swing'
import { buildWalls } from './cityGeometry.js'
import { describe, expect, it, vi } from 'vitest'
import { createSwingVisual, ropePresentation } from './swingVisual.js'

describe('visual local da Teia Urbana', () => {
    it('não carrega o Detalhado por padrão e reutiliza os recursos na mesma sessão', async () => {
        const look = { dispose: vi.fn() }
        const prepare = vi.fn(() => look)
        const load = vi.fn(() => Promise.resolve(prepare))
        const apply = vi.fn<(resource: typeof look | null) => void>()
        const visual = createSwingVisual(load, apply)
        expect(load).not.toHaveBeenCalled()
        await visual.select('detailed')
        await visual.select('classic')
        await visual.select('detailed')
        expect(load).toHaveBeenCalledTimes(1)
        expect(prepare).toHaveBeenCalledTimes(1)
        expect(apply.mock.calls.map(([look]) => look)).toEqual([
            look,
            null,
            look,
        ])
        visual.dispose()
        expect(look.dispose).toHaveBeenCalledOnce()
    })

    it('rejeita resultados obsoletos sem preparar recursos após voltar ao Clássico', async () => {
        const pendingLoad: {
            resolve?: (prepare: () => { dispose(): void }) => void
        } = {}
        const delayed = new Promise<() => { dispose(): void }>((resolve) => {
            pendingLoad.resolve = resolve
        })
        const prepare = vi.fn(() => ({ dispose: vi.fn() }))
        const apply = vi.fn()
        const visual = createSwingVisual(() => delayed, apply)
        const pending = visual.select('detailed')
        await visual.select('classic')
        pendingLoad.resolve?.(prepare)
        await expect(pending).resolves.toBe(false)
        expect(prepare).not.toHaveBeenCalled()
        expect(apply).toHaveBeenCalledExactlyOnceWith(null)
    })

    it('mantém o Clássico em falha e permite repetir o carregamento', async () => {
        const look = { dispose: vi.fn() }
        const load = vi
            .fn<() => Promise<() => typeof look>>()
            .mockRejectedValueOnce(new Error('recurso indisponível'))
            .mockResolvedValueOnce(() => look)
        const apply = vi.fn<(resource: typeof look | null) => void>()
        const visual = createSwingVisual(load, apply)
        await expect(visual.select('detailed')).rejects.toThrow(
            'recurso indisponível',
        )
        expect(apply).toHaveBeenLastCalledWith(null)
        await expect(visual.select('detailed')).resolves.toBe(true)
        expect(apply).toHaveBeenLastCalledWith(look)
    })

    it('distingue balanço, puxão e soltura no Detalhado', () => {
        const rope = {
            side: 1 as const,
            anchor: { x: 0, y: 100, z: 30 },
            length: 32,
        }
        expect(ropePresentation(undefined, true)).toBe('released')
        expect(ropePresentation(rope, true)).toBe('swinging')
        expect(ropePresentation({ ...rope, pulling: true }, true)).toBe(
            'pulling',
        )
        expect(ropePresentation({ ...rope, pulling: true }, false)).toBe(
            'classic',
        )
    })
    it('atribui uma família visual a cada face de Midtown, inclusive perto dos limites', () => {
        const city = JSON.parse(midtown) as City
        const mesh = buildWalls(city)
        const styles = mesh.facadeStyles ?? new Float32Array()
        expect(styles).toHaveLength(mesh.positions.length / 3)
        expect(new Set(styles)).toEqual(new Set([0, 1]))
        for (const axis of [0, 2]) {
            const coordinates = mesh.positions.filter(
                (_, index) => index % 3 === axis,
            )
            for (const bound of [
                Math.min(...coordinates),
                Math.max(...coordinates),
            ]) {
                const edge = coordinates.findIndex((value) => value === bound)
                expect(edge).toBeGreaterThanOrEqual(0)
                expect([0, 1]).toContain(styles[edge])
            }
        }
    })
})
