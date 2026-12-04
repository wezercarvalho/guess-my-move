import { type ActiveWeb } from '@guess-my-move/swing'

export type SwingVisual = 'classic' | 'detailed'

export function createSwingVisual<T extends { dispose(): void }>(
    load: () => Promise<() => T>,
    apply: (look: T | null) => void,
) {
    let cached: T | null = null
    let pending: Promise<() => T> | null = null
    let request = 0
    let disposed = false

    return {
        async select(visual: SwingVisual): Promise<boolean> {
            if (disposed) return false
            const current = ++request
            if (visual === 'classic') {
                apply(null)
                return true
            }
            try {
                if (!cached) {
                    pending ??= load().catch((error: unknown) => {
                        pending = null
                        throw error
                    })
                    const prepare = await pending
                    if (current !== request) return false
                    cached = prepare()
                }
                apply(cached)
                return true
            } catch (error) {
                if (current !== request) return false
                apply(null)
                throw error
            }
        },
        dispose() {
            disposed = true
            request++
            cached?.dispose()
            cached = null
        },
    }
}

export function ropePresentation(
    web: ActiveWeb | undefined,
    detailed: boolean,
) {
    if (!web) return 'released'
    if (!detailed) return 'classic'
    return web.pulling ? 'pulling' : 'swinging'
}
