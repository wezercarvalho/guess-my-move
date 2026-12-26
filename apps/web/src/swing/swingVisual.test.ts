import { describe, expect, it, vi } from 'vitest'
import { createSwingVisual } from './swingVisual.js'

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

    it('só aplica o Detalhado depois de preparar os shaders e desiste se o jogador voltou', async () => {
        const look = { dispose: vi.fn() }
        const ready: { resolve?: () => void } = {}
        const warm = vi.fn(
            () =>
                new Promise<void>((resolve) => {
                    ready.resolve = resolve
                }),
        )
        const apply = vi.fn<(resource: typeof look | null) => void>()
        const visual = createSwingVisual(
            () => Promise.resolve(() => look),
            apply,
            warm,
        )
        const pending = visual.select('detailed')
        await vi.waitFor(() => expect(warm).toHaveBeenCalledWith(look))
        expect(apply).not.toHaveBeenCalled()
        await visual.select('classic')
        ready.resolve?.()
        await expect(pending).resolves.toBe(false)
        expect(apply).toHaveBeenCalledExactlyOnceWith(null)
        await expect(visual.select('detailed')).resolves.toBe(true)
        expect(warm).toHaveBeenCalledOnce()
        expect(apply).toHaveBeenLastCalledWith(look)
    })

    it('descarta a cena que não ficou pronta e prepara outra na nova tentativa', async () => {
        const looks = [{ dispose: vi.fn() }, { dispose: vi.fn() }]
        const prepare = vi.fn(() => looks[prepare.mock.calls.length - 1])
        const warm = vi
            .fn<() => Promise<void>>()
            .mockRejectedValueOnce(new Error('shader recusado'))
            .mockResolvedValueOnce()
        const apply = vi.fn()
        const visual = createSwingVisual(
            () => Promise.resolve(prepare),
            apply,
            warm,
        )
        await expect(visual.select('detailed')).rejects.toThrow(
            'shader recusado',
        )
        expect(apply).toHaveBeenCalledExactlyOnceWith(null)
        expect(looks[0].dispose).toHaveBeenCalledOnce()
        await expect(visual.select('detailed')).resolves.toBe(true)
        expect(warm).toHaveBeenCalledTimes(2)
        expect(apply).toHaveBeenLastCalledWith(looks[1])
        visual.dispose()
        expect(looks[0].dispose).toHaveBeenCalledOnce()
        expect(looks[1].dispose).toHaveBeenCalledOnce()
    })
})
