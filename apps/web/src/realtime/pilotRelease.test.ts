import { describe, expect, it, vi } from 'vitest'
import { checkPilotRelease } from './pilotRelease.js'

const current = 'a'.repeat(40)
const next = 'b'.repeat(40)

describe('atualização do piloto no lobby', () => {
    it('permite desenvolvimento e a revisão atual', async () => {
        const read = vi.fn(() => Promise.resolve({ revision: current }))
        const reload = vi.fn()
        expect(await checkPilotRelease('', read, sessionStorage, reload)).toBe(
            'ready',
        )
        expect(read).not.toHaveBeenCalled()
        expect(
            await checkPilotRelease(current, read, sessionStorage, reload),
        ).toBe('ready')
        expect(reload).not.toHaveBeenCalled()
    })

    it('tenta recarregar a mesma revisão pendente uma única vez', async () => {
        sessionStorage.clear()
        const read = vi.fn(() => Promise.resolve({ revision: next }))
        const reload = vi.fn()
        expect(
            await checkPilotRelease(current, read, sessionStorage, reload),
        ).toBe('reloading')
        expect(
            await checkPilotRelease(current, read, sessionStorage, reload),
        ).toBe('unavailable')
        expect(reload).toHaveBeenCalledTimes(1)
        expect(
            await checkPilotRelease(next, read, sessionStorage, reload),
        ).toBe('ready')
    })

    it('bloqueia a criação quando o estado não pode ser confirmado', async () => {
        const reload = vi.fn()
        const read = vi.fn(() =>
            Promise.reject(new Error('piloto indisponível')),
        )
        expect(
            await checkPilotRelease(current, read, sessionStorage, reload),
        ).toBe('unavailable')
        expect(reload).not.toHaveBeenCalled()
    })
})
