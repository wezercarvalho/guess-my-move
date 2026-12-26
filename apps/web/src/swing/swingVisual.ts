export type SwingVisual = 'classic' | 'detailed'

export function createSwingVisual<T extends { dispose(): void }>(
    load: () => Promise<() => T>,
    apply: (look: T | null) => void,
    /** Compila os shaders antes da troca, para o jogo não travar no primeiro quadro. */
    warm?: (look: T) => Promise<void>,
) {
    let cached: T | null = null
    let warming: Promise<void> | null = null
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
            let look: T | null = null
            try {
                if (!cached) {
                    pending ??= load().catch((error: unknown) => {
                        pending = null
                        throw error
                    })
                    const prepare = await pending
                    if (current !== request) return false
                    cached = prepare()
                    warming = warm?.(cached) ?? null
                }
                look = cached
                await warming
                if (current !== request) return false
                apply(look)
                return true
            } catch (error) {
                if (current === request) apply(null)
                // Cena que não ficou pronta não serve: a próxima tentativa prepara outra do zero.
                if (look && cached === look) {
                    cached = null
                    warming = null
                    look.dispose()
                }
                if (current !== request) return false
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
