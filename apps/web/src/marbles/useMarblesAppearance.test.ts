import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { loadRealisticArt, type RealisticArt } from './realisticArt.js'
import { useMarblesAppearance } from './useMarblesAppearance.js'

vi.mock(import('./realisticArt.js'), async (original) => ({
    ...(await original()),
    loadRealisticArt: vi.fn(),
}))

const art = {} as RealisticArt
const key = 'gmm.marbles.theme'

beforeEach(() => {
    localStorage.clear()
    vi.mocked(loadRealisticArt).mockReset()
})

describe('preferências visuais da Bolita', () => {
    it('começa no Clássico e só carrega a arte quando o Detalhado é escolhido', async () => {
        vi.mocked(loadRealisticArt).mockResolvedValue(art)
        const { result, unmount } = renderHook(useMarblesAppearance)
        expect(result.current.theme).toBe('classic')
        expect(loadRealisticArt).not.toHaveBeenCalled()
        act(() => result.current.selectTheme('realistic'))
        expect(result.current.art).toBeNull()
        expect(localStorage.getItem(key)).toBeNull()
        await waitFor(() => expect(result.current.art).toBe(art))
        expect(localStorage.getItem(key)).toBe('realistic')
        act(() => result.current.selectShooter('iron'))
        unmount()
        const reopened = renderHook(useMarblesAppearance)
        expect(reopened.result.current.shooter).toBe('iron')
        expect(reopened.result.current.theme).toBe('realistic')
        await waitFor(() => expect(reopened.result.current.art).toBe(art))
    })

    it('continua no Clássico quando uma carga anterior termina depois da troca', async () => {
        let complete: (loaded: RealisticArt) => void = () => {}
        const pending = new Promise<RealisticArt>((resolve) => {
            complete = resolve
        })
        vi.mocked(loadRealisticArt).mockReturnValue(pending)
        const { result } = renderHook(useMarblesAppearance)
        act(() => result.current.selectTheme('realistic'))
        act(() => result.current.selectTheme('classic'))
        await act(async () => {
            complete(art)
            await pending
        })
        expect(result.current.art).toBeNull()
        expect(result.current.theme).toBe('classic')
        expect(localStorage.getItem(key)).toBe('classic')
    })

    it('volta ao Clássico na falha de carregamento e permite tentar de novo', async () => {
        vi.mocked(loadRealisticArt)
            .mockRejectedValueOnce(new Error('arquivo indisponível'))
            .mockResolvedValueOnce(art)
        const { result } = renderHook(useMarblesAppearance)
        act(() => result.current.selectTheme('realistic'))
        await waitFor(() => expect(result.current.failed).toBe(true))
        expect(result.current.theme).toBe('classic')
        expect(result.current.art).toBeNull()
        act(() => result.current.selectTheme('realistic'))
        await waitFor(() => expect(result.current.art).toBe(art))
        expect(result.current.failed).toBe(false)
        act(() => result.current.fallback())
        expect(result.current.theme).toBe('classic')
        expect(result.current.art).toBeNull()
        expect(result.current.failed).toBe(true)
        expect(localStorage.getItem(key)).toBe('classic')
    })
})
