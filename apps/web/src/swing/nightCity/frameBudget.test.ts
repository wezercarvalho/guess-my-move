import { describe, expect, it } from 'vitest'

import { createFrameBudget } from './frameBudget.js'

/** Alimenta o orçamento com quadros de `ms` de duração; devolve a última escala. */
function run(budget: ReturnType<typeof createFrameBudget>, clock: { now: number }, frames: number, ms: number) {
    let scale = 1
    for (let i = 0; i < frames; i++) {
        clock.now += ms
        scale = budget.sample(clock.now)
    }
    return scale
}

describe('createFrameBudget', () => {
    it('mantém a escala 1 num aparelho saudável a 60 Hz', () => {
        const budget = createFrameBudget()
        const clock = { now: 1000 }
        expect(budget.sample(clock.now)).toBe(1)
        expect(run(budget, clock, 2000, 16.7)).toBe(1)
    })

    it('não mede durante o aquecimento', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        // 1,4 s lentos não bastam para decidir nada.
        expect(run(budget, clock, 35, 40)).toBe(1)
        // Depois do aquecimento ainda falta uma janela inteira.
        expect(run(budget, clock, 80, 40)).toBe(1)
        expect(run(budget, clock, 12, 40)).toBe(0.85)
    })

    it('desce um degrau por janela enquanto a GPU for o gargalo e melhora', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        run(budget, clock, 40, 16.7)
        expect(run(budget, clock, 120, 40)).toBe(0.85)
        // 40 ms -> 30 ms (25%) ainda lento: desce de novo.
        expect(run(budget, clock, 90, 30)).toBe(0.7)
        // 30 ms -> 22,5 ms (25%) ainda acima de 22: desce até o mínimo.
        expect(run(budget, clock, 90, 22.5)).toBe(0.55)
        // 22,5 ms -> 16 ms: melhorou e já está saudável.
        expect(run(budget, clock, 90, 16)).toBe(0.55)
    })

    it('para na menor escala, sem passar dela', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        // O quadro custa o que se desenha, e nem a menor escala basta.
        let scale = 1
        for (let i = 0; i < 400; i++) scale = run(budget, clock, 1, 100 * scale)
        expect(scale).toBe(0.55)
        expect(run(budget, clock, 500, 40)).toBe(0.55)
    })

    it('se a mediana não melhora 8%, o gargalo é a CPU: volta e não tenta mais', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        expect(run(budget, clock, 140, 30)).toBe(0.85)
        // Melhora de apenas 3% em todas as escalas: não é a GPU.
        expect(run(budget, clock, 90, 29.1)).toBe(0.7)
        expect(run(budget, clock, 90, 29.1)).toBe(0.55)
        expect(run(budget, clock, 90, 29.1)).toBe(1)
        // Mesmo continuando lento, nunca mais desce nesta sessão.
        expect(run(budget, clock, 1000, 50)).toBe(1)
    })

    it('mantém a queda quando a melhora é de pelo menos 8%', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        run(budget, clock, 140, 30)
        expect(run(budget, clock, 90, 27.5)).toBe(0.7)
    })

    it('tela limitada a 30 Hz não melhora ao baixar a escala e volta a 1', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        expect(run(budget, clock, 140, 33.3)).toBe(0.85)
        expect(run(budget, clock, 270, 33.3)).toBe(1)
        expect(run(budget, clock, 1000, 33.3)).toBe(1)
    })

    it('insiste até a escala que faz o quadro caber no intervalo do monitor', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        expect(run(budget, clock, 140, 33.3)).toBe(0.85)
        // O quadro ficou mais leve, mas o monitor ainda o arredonda para 33,3 ms.
        expect(run(budget, clock, 90, 33.3)).toBe(0.7)
        expect(run(budget, clock, 500, 16.7)).toBe(0.7)
    })

    it('volta à última escala que ajudou quando as seguintes não mudam nada', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        expect(run(budget, clock, 140, 40)).toBe(0.85)
        expect(run(budget, clock, 90, 30)).toBe(0.7)
        expect(run(budget, clock, 90, 30)).toBe(0.55)
        expect(run(budget, clock, 90, 30)).toBe(0.85)
    })

    it('ignora a mediana com picos isolados', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        run(budget, clock, 40, 16.7)
        let scale = 1
        for (let i = 0; i < 300; i++) scale = run(budget, clock, 1, i % 10 === 0 ? 120 : 16.7)
        expect(scale).toBe(1)
    })

    it('uma pausa (aba escondida) reinicia a janela', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        run(budget, clock, 40, 16.7)
        run(budget, clock, 80, 40)
        // Quase uma janela lenta; a pausa descarta o que foi medido.
        clock.now += 5000
        expect(budget.sample(clock.now)).toBe(1)
        expect(run(budget, clock, 89, 40)).toBe(1)
        expect(run(budget, clock, 1, 40)).toBe(0.85)
    })

    it('a pausa não conta como quadro lento nem como melhora', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        run(budget, clock, 140, 30)
        clock.now += 10_000
        budget.sample(clock.now)
        expect(run(budget, clock, 89, 30)).toBe(0.85)
        expect(run(budget, clock, 1, 30)).toBe(0.7)
    })

    it('ignora carimbos repetidos', () => {
        const budget = createFrameBudget()
        budget.sample(0)
        expect(budget.sample(0)).toBe(1)
        expect(budget.sample(-5)).toBe(1)
    })

    it('reset volta a 1, refaz o aquecimento e devolve a chance de tentar', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        run(budget, clock, 140, 30)
        expect(run(budget, clock, 600, 30)).toBe(1)
        budget.reset()
        clock.now += 100
        expect(budget.sample(clock.now)).toBe(1)
        expect(run(budget, clock, 50, 30)).toBe(1)
        expect(run(budget, clock, 90, 30)).toBe(0.85)
    })

    it('aceita escalas, janela e limites próprios, inclusive janela par', () => {
        const budget = createFrameBudget({ scales: [1, 0.5], windowFrames: 10, warmupMs: 0, slowMs: 30, gapMs: 100 })
        const clock = { now: 0 }
        budget.sample(0)
        expect(run(budget, clock, 10, 25)).toBe(1)
        expect(run(budget, clock, 10, 40)).toBe(0.5)
        expect(run(budget, clock, 10, 20)).toBe(0.5)
        expect(run(budget, clock, 100, 100)).toBe(0.5)
    })

    it('uma lentidão passageira não deixa a imagem borrada para sempre', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        run(budget, clock, 100, 16.7)
        // A máquina engasga e se recupera no meio da conferência.
        expect(run(budget, clock, 100, 40)).toBe(0.85)
        expect(run(budget, clock, 500, 16.7)).toBe(0.85)
        expect(run(budget, clock, 500, 16.7)).toBe(1)
        expect(run(budget, clock, 3000, 16.7)).toBe(1)
    })

    it('sobe também da menor escala, um degrau por vez', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        run(budget, clock, 40, 40)
        run(budget, clock, 90, 60)
        run(budget, clock, 90, 40)
        expect(run(budget, clock, 90, 30)).toBe(0.55)
        const seen = new Set<number>()
        for (let i = 0; i < 4000; i++) seen.add(run(budget, clock, 1, 16.7))
        expect([...seen]).toEqual([0.55, 0.7, 0.85, 1])
    })

    it('com a GPU no limite de verdade, testa poucas vezes e para de oscilar', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        let scale = budget.sample(0)
        const changes: number[] = []
        for (let i = 0; i < 20_000; i++) {
            const next = run(budget, clock, 1, scale === 1 ? 33.3 : 16.7)
            if (next !== scale) changes.push(next)
            scale = next
        }
        // A queda, depois três testes que falham.
        expect(changes).toEqual([0.85, 1, 0.85, 1, 0.85, 1, 0.85])
    })

    it('mede também um aparelho que passa de 250 ms por quadro', () => {
        const budget = createFrameBudget()
        const clock = { now: 0 }
        budget.sample(0)
        run(budget, clock, 5, 300)
        // A janela fecha pelo tempo: noventa quadros levariam quase meio minuto.
        expect(run(budget, clock, 14, 300)).toBe(0.85)
    })
})
