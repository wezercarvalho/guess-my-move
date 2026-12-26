import { type City, type CityRoad } from '@guess-my-move/swing'
import { describe, expect, it } from 'vitest'

import midtown from '../../../public/swing/midtown.json?raw'
import {
    type StreetNetwork,
    buildNetwork,
    createRoadQuery,
    crossingClearance,
    pointAt,
    straightRuns,
} from './streetNetwork.js'

const city = JSON.parse(midtown) as City

const road = (width: number, ...line: number[]): CityRoad => ({ width, line })

/** Todos os números da rede, em ordem, para comparar byte a byte. */
function bytesOf(network: StreetNetwork): Uint8Array {
    const numbers: number[] = []
    for (const corridor of network.corridors) numbers.push(corridor.id, corridor.width, corridor.length, ...corridor.points, ...corridor.cum)
    for (const crossing of network.crossings)
        numbers.push(crossing.x, crossing.z, crossing.a, crossing.b, crossing.sa, crossing.sb, crossing.ea, crossing.eb)
    for (const span of network.spans)
        numbers.push(span.corridor, span.from, span.to, span.startsAtCrossing ? 1 : 0, span.endsAtCrossing ? 1 : 0)
    for (const plug of network.plugs) numbers.push(plug.corridor, plug.from, plug.to)
    return new Uint8Array(Float64Array.from(numbers).buffer)
}

describe('rede de ruas', () => {
    it('encadeia pedaços colineares que se encontram numa via só', () => {
        const network = buildNetwork([road(10, 0, 0, 50, 0), road(10, 50, 0, 120, 0.5)])
        expect(network.corridors).toHaveLength(1)
        const [corridor] = network.corridors
        expect(corridor?.length).toBeCloseTo(120, 0)
        expect(corridor?.width).toBe(10)
        // Orientada para o lado positivo do eixo dominante, qualquer que seja a ordem do mapa.
        const reversed = buildNetwork([road(10, 120, 0.5, 50, 0), road(10, 50, 0, 0, 0)])
        expect(reversed.corridors[0]?.points[0]).toBeLessThan(reversed.corridors[0]?.points.at(-2) ?? 0)
    })

    it('não junta pedaços de larguras muito diferentes nem curvas fechadas', () => {
        expect(buildNetwork([road(6, 0, 0, 50, 0), road(14, 50, 0, 120, 0)]).corridors).toHaveLength(2)
        expect(buildNetwork([road(10, 0, 0, 50, 0), road(10, 50, 0, 50, 70)]).corridors).toHaveLength(2)
    })

    it('descarta o trecho repetido de uma via sobreposta', () => {
        const network = buildNetwork([road(10, 0, 0, 200, 0), road(10, 0, 1, 200, 1)])
        expect(network.corridors).toHaveLength(1)
        // A mais larga fica com o trecho coberto.
        const wide = buildNetwork([road(8, 0, 1, 200, 1), road(14, 0, 0, 200, 0)])
        expect(wide.corridors).toHaveLength(1)
        expect(wide.corridors[0]?.width).toBe(14)
    })

    it('acha o cruzamento e interrompe as marcações dele', () => {
        const network = buildNetwork([road(10, 0, 0, 200, 0), road(8, 100, -100, 100, 100)])
        expect(network.corridors).toHaveLength(2)
        expect(network.crossings).toHaveLength(1)
        const [crossing] = network.crossings
        expect(crossing?.x).toBeCloseTo(100, 1)
        expect(crossing?.z).toBeCloseTo(0, 1)
        const horizontal = network.corridors.find((corridor) => corridor.width === 10)
        const spans = network.spans.filter((span) => span.corridor === horizontal?.id)
        expect(spans).toHaveLength(2)
        expect(spans[0]?.endsAtCrossing).toBe(true)
        expect(spans[0]?.startsAtCrossing).toBe(false)
        expect(spans[1]?.startsAtCrossing).toBe(true)
        // Os trechos terminam onde o tampão do cruzamento começa, sem sobra nem buraco.
        const plug = network.plugs.find((item) => item.corridor === horizontal?.id)
        expect(spans[0]?.to).toBeCloseTo(plug?.from ?? -1, 5)
        expect(spans[1]?.from).toBeCloseTo(plug?.to ?? -1, 5)
        expect(crossingClearance(network, horizontal?.id ?? 0, 100)).toBe(0)
        expect(crossingClearance(network, horizontal?.id ?? 0, 50)).toBeGreaterThan(40)
        expect(crossingClearance(network, 99, 50)).toBe(Infinity)
    })

    it('corta o pedaço numa quina fechada para a fita do asfalto não dobrar', () => {
        const network = buildNetwork([road(10, 0, 0, 100, 0, 100, 100)])
        expect(network.corridors).toHaveLength(2)
        expect(network.crossings).toHaveLength(1)
    })

    it('trata a esquina e o T como cruzamentos que terminam a via', () => {
        const tee = buildNetwork([road(10, 0, 0, 200, 0), road(8, 100, 0, 100, 100)])
        expect(tee.crossings).toHaveLength(1)
        const stem = tee.corridors.find((corridor) => corridor.width === 8)
        const stemSpans = tee.spans.filter((span) => span.corridor === stem?.id)
        expect(stemSpans).toHaveLength(1)
        // O T nasce no cruzamento e termina solto na outra ponta.
        expect(stemSpans[0]?.startsAtCrossing).toBe(true)
        expect(stemSpans[0]?.endsAtCrossing).toBe(false)
        const corner = buildNetwork([road(10, 0, 0, 100, 0), road(10, 100, 0, 100, 100)])
        expect(corner.crossings).toHaveLength(1)
        expect(corner.plugs.length).toBeGreaterThanOrEqual(2)
    })

    it('funde cruzamentos próximos e cobre as pontas curtas', () => {
        const network = buildNetwork([
            road(10, 0, 0, 200, 0),
            road(8, 100, -50, 100, 50),
            road(8, 108, -50, 108, 50),
            road(8, 2, -50, 2, 50),
        ])
        const horizontal = network.corridors.find((corridor) => corridor.width === 10)
        const plugs = network.plugs.filter((item) => item.corridor === horizontal?.id)
        // O cruzamento em x=2 engole a ponta de 4 m: o tampão começa em 0.
        expect(plugs[0]?.from).toBe(0)
        // Os de x=100 e x=108 viram um tampão só.
        expect(plugs).toHaveLength(2)
        for (let i = 1; i < plugs.length; i++) expect(plugs[i]?.from).toBeGreaterThan(plugs[i - 1]?.to ?? Infinity)
    })

    it('mede o ponto da via e limita ao seu comprimento', () => {
        const network = buildNetwork([road(10, 0, 0, 100, 0, 190, 20)])
        const corridor = network.corridors[0]
        expect(corridor).toBeDefined()
        if (!corridor) return
        expect(pointAt(corridor, 50)).toMatchObject({ x: 50, z: 0 })
        expect(pointAt(corridor, -5).x).toBe(0)
        expect(pointAt(corridor, 1e6)).toMatchObject({ x: 190, z: 20 })
    })

    it('divide a via em trechos retos para o tráfego não cortar curva', () => {
        const network = buildNetwork([road(10, 0, 0, 100, 0, 200, 25)])
        const corridor = network.corridors[0]
        if (!corridor) throw new Error('sem via')
        const runs = straightRuns(corridor)
        expect(runs).toHaveLength(2)
        expect(runs.reduce((sum, run) => sum + run.length, 0)).toBeCloseTo(corridor.length, 5)
        expect(straightRuns(corridor, 100)).toHaveLength(1)
    })

    it('consulta a distância até a borda do asfalto', () => {
        const network = buildNetwork([road(10, 0, 0, 200, 0), road(8, 50, 100, 150, 100)])
        const query = createRoadQuery(network)
        expect(query.gap(100, 10)).toBeCloseTo(5, 5)
        expect(query.gap(100, 0)).toBeCloseTo(-5, 5)
        expect(query.gap(100, 50)).toBeGreaterThan(30)
        // Ignorar a via mostra a outra, mais longe.
        const first = network.corridors[0]
        expect(query.gap(100, 10, first?.id)).toBeGreaterThan(query.gap(100, 10))
    })

    it('constrói a rede da cidade real de forma determinística e rápida', () => {
        buildNetwork(city.roads)
        const start = performance.now()
        const first = buildNetwork(city.roads)
        const elapsed = performance.now() - start
        // A meta é ~50 ms; a folga cobre uma máquina ocupada.
        expect(elapsed).toBeLessThan(400)
        const second = buildNetwork(city.roads)
        expect(bytesOf(second)).toEqual(bytesOf(first))
        // Os pedaços da mesma avenida viram uma via longa.
        expect(Math.max(...first.corridors.map((corridor) => corridor.length))).toBeGreaterThan(1000)
        expect(first.crossings.length).toBeGreaterThan(50)
    })

    it('mantém trechos e tampões consistentes em toda a cidade', () => {
        const network = buildNetwork(city.roads)
        for (const corridor of network.corridors) {
            const pieces = [
                ...network.spans.filter((span) => span.corridor === corridor.id).map((span) => [span.from, span.to] as const),
                ...network.plugs.filter((item) => item.corridor === corridor.id).map((item) => [item.from, item.to] as const),
            ].sort((a, b) => a[0] - b[0])
            let cursor = 0
            for (const [from, to] of pieces) {
                // Nada se sobrepõe e nada deixa buraco: a via inteira é coberta.
                expect(from).toBeGreaterThanOrEqual(cursor - 1e-6)
                expect(from).toBeLessThanOrEqual(cursor + 1e-6)
                expect(to).toBeGreaterThan(from)
                cursor = to
            }
            expect(cursor).toBeCloseTo(corridor.length, 5)
        }
    })
})
