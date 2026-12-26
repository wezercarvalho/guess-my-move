/**
 * Orçamento de quadro: protege a taxa de quadros baixando a resolução do desenho.
 *
 * Por que assim: o jogo roda rastreio de mãos junto com o desenho, então um aparelho fraco pode
 * ficar abaixo de 45 fps. Só vale reduzir resolução quando o gargalo é a GPU. Por isso cada queda
 * é conferida. Como o monitor arredonda o quadro para 16,7 ou 33,3 ms, uma queda sozinha pode não
 * mudar nada; por isso as quedas seguem até a menor escala antes da conclusão. Se nem ela melhorou
 * a mediana, o gargalo é outro (CPU, rastreio, monitor de 30 Hz) e a escala volta à última que
 * ajudou, sem descer de novo na sessão.
 *
 * Uma lentidão passageira não pode deixar a imagem borrada para sempre: depois de várias janelas
 * saudáveis, uma janela testa a escala acima. Cada teste que falha dobra a espera, e poucos
 * fracassos encerram as tentativas, para a imagem não oscilar.
 */

export interface FrameBudgetOptions {
    /** Escalas permitidas, da mais nítida à mais leve. */
    readonly scales?: readonly number[]
    /** Quadros por janela de medição. */
    readonly windowFrames?: number
    /** Duração, em ms, que fecha a janela antes disso num aparelho muito lento. */
    readonly windowMs?: number
    /** Tempo, em ms, antes de começar a medir (compilação de shaders, carga de texturas). */
    readonly warmupMs?: number
    /** Mediana, em ms, acima da qual a escala desce. */
    readonly slowMs?: number
    /** Intervalos maiores que isso (aba escondida, pausa) reiniciam a janela. */
    readonly gapMs?: number
    /** Melhora mínima da mediana, em fração, para manter a escala menor. */
    readonly minGain?: number
    /** Janelas saudáveis seguidas antes de testar a escala acima. */
    readonly healthyWindows?: number
    /** Subidas fracassadas que encerram as tentativas. */
    readonly maxFailures?: number
}

export interface FrameBudget {
    /** Recebe o instante do quadro, em ms, e devolve a escala de resolução atual. */
    sample(now: number): number
    /** Recomeça do zero, para quando o visual ou o tamanho da tela muda. */
    reset(): void
}

/** Menos quadros que isso não dão uma mediana confiável. */
const MIN_FRAMES = 10

export function createFrameBudget(options: FrameBudgetOptions = {}): FrameBudget {
    const {
        scales = [1, 0.85, 0.7, 0.55],
        windowFrames = 90,
        windowMs = 4000,
        warmupMs = 1500,
        slowMs = 22,
        gapMs = 1500,
        minGain = 0.08,
        healthyWindows = 8,
        maxFailures = 3,
    } = options
    const deltas = new Float64Array(windowFrames)
    const fresh = () => ({
        count: 0,
        elapsed: 0,
        level: 0,
        last: Number.NaN,
        warmupEnd: Number.NaN,
        /** Última escala que comprovadamente ajudou. */
        settled: 0,
        /** Mediana medida em `settled`, enquanto as quedas seguintes esperam a conferência. */
        before: Number.NaN,
        gaveUp: false,
        healthy: 0,
        wait: healthyWindows,
        failures: 0,
        /** `testing`: a janela atual testa a escala acima. `raised`: a última mudança foi uma subida. */
        climb: 'none' as 'none' | 'testing' | 'raised',
    })
    let state = fresh()

    const median = (count: number) => {
        const sorted = deltas.slice(0, count).sort()
        const middle = count >> 1
        return count % 2 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
    }

    const failClimb = () => {
        state.failures++
        state.wait *= 2
        state.climb = 'none'
    }

    const evaluate = (current: number) => {
        const slow = current > slowMs
        if (state.climb === 'testing') {
            if (slow) {
                state.level = state.settled
                failClimb()
            } else {
                state.settled = state.level
                state.climb = 'raised'
            }
            return
        }
        if (!Number.isNaN(state.before)) {
            if (!slow || current <= state.before * (1 - minGain)) {
                state.settled = state.level
                state.before = Number.NaN
            } else if (state.level === scales.length - 1) {
                state.level = state.settled
                state.before = Number.NaN
                state.gaveUp = true
                return
            }
        }
        if (!slow) {
            if (state.level > 0 && state.failures < maxFailures && ++state.healthy >= state.wait) {
                state.healthy = 0
                state.level--
                state.climb = 'testing'
            }
            return
        }
        state.healthy = 0
        if (state.gaveUp || state.level === scales.length - 1) return
        // A escala testada passou na conferência, mas não se sustentou.
        if (state.climb === 'raised') failClimb()
        if (Number.isNaN(state.before)) state.before = current
        state.level++
    }

    return {
        sample(now) {
            const scale = () => scales[state.level] ?? 1
            if (Number.isNaN(state.last)) {
                state.last = now
                state.warmupEnd = now + warmupMs
                return scale()
            }
            const delta = now - state.last
            state.last = now
            if (delta <= 0) return scale()
            if (delta > gapMs) {
                state.count = 0
                state.elapsed = 0
                return scale()
            }
            if (now < state.warmupEnd) return scale()
            deltas[state.count++] = delta
            state.elapsed += delta
            if (state.count === windowFrames || (state.elapsed >= windowMs && state.count >= MIN_FRAMES)) {
                const current = median(state.count)
                state.count = 0
                state.elapsed = 0
                evaluate(current)
            }
            return scale()
        },
        reset() {
            state = fresh()
        },
    }
}
