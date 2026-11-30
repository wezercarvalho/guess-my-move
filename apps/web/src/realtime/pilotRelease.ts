/// <reference types="vite/client" />

const RELOAD_KEY = 'guess-my-move:pilot-release-reload'
const SHA = /^[0-9a-f]{40}$/
const compiledRevision: unknown = import.meta.env?.VITE_RELEASE_SHA
export const pilotRevision =
    typeof compiledRevision === 'string' ? compiledRevision : ''

export const releaseUnavailable =
    'Não foi possível confirmar a versão do jogo. Tente criar a sala novamente.'

export async function checkPilotRelease(
    current: string,
    read: () => Promise<unknown>,
    storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
    reload: () => void,
): Promise<'ready' | 'reloading' | 'unavailable'> {
    if (!current) return 'ready'
    try {
        const state = await read()
        const revision =
            state && typeof state === 'object' && 'revision' in state
                ? state.revision
                : null
        if (typeof revision !== 'string' || !SHA.test(revision))
            return 'unavailable'
        if (revision === current) {
            if (storage.getItem(RELOAD_KEY) === current)
                storage.removeItem(RELOAD_KEY)
            return 'ready'
        }
        if (storage.getItem(RELOAD_KEY) === revision) return 'unavailable'
        storage.setItem(RELOAD_KEY, revision)
        reload()
        return 'reloading'
    } catch {
        return 'unavailable'
    }
}

export async function ensurePilotRelease(
    canReload: () => boolean = () => true,
): Promise<'ready' | 'reloading' | 'unavailable'> {
    const current = pilotRevision
    if (!current) return 'ready'
    try {
        return await checkPilotRelease(
            current,
            async () => {
                const response = await fetch(
                    '/.well-known/guess-my-move-release',
                    {
                        cache: 'no-store',
                        signal: AbortSignal.timeout(3000),
                    },
                )
                const state: unknown = response.ok
                    ? await response.json()
                    : null
                return canReload() ? state : null
            },
            window.sessionStorage,
            () => window.location.reload(),
        )
    } catch {
        return 'unavailable'
    }
}
