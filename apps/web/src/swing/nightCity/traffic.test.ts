import { type City, createCityIndex, findSpawn } from '@guess-my-move/swing'
import { type InstancedBufferGeometry, PerspectiveCamera } from 'three'
import { describe, expect, it } from 'vitest'

import midtown from '../../../public/swing/midtown.json?raw'
import { noiseTexture } from './atmosphere.js'
import { buildNetwork, createRoadQuery } from './streetNetwork.js'
import { MAX_VEHICLES, type Vehicle, busMesh, carMesh, createTraffic, planTraffic } from './traffic.js'

const city = JSON.parse(midtown) as City
const network = buildNetwork(city.roads)
const focus = findSpawn(createCityIndex(city))
const vehicles = planTraffic(network, MAX_VEHICLES, focus)

function bytesOf(list: readonly Vehicle[]): Uint8Array {
    const numbers = list.flatMap((v) => [v.x, v.z, v.dx, v.dz, v.length, v.phase, v.speed, v.bus ? 1 : 0, ...v.color, v.seed, v.lane])
    return new Uint8Array(Float64Array.from(numbers).buffer)
}

describe('plano do tráfego', () => {
    it('respeita o teto e concentra o tráfego nas avenidas', () => {
        expect(vehicles.length).toBeLessThanOrEqual(MAX_VEHICLES)
        expect(vehicles.length).toBeGreaterThan(500)
        const onAvenues = vehicles.filter((v) => (network.corridors[v.corridor]?.width ?? 0) >= 14).length
        expect(onAvenues / vehicles.length).toBeGreaterThan(0.75)
        expect(vehicles.some((v) => v.bus)).toBe(true)
        expect(planTraffic(network, 120, focus).length).toBeLessThanOrEqual(120)
    })

    it('é determinístico, byte a byte', () => {
        expect(bytesOf(planTraffic(network, MAX_VEHICLES, focus))).toEqual(bytesOf(vehicles))
    })

    it('anda pela direita e dentro da pista, em qualquer instante do ciclo', () => {
        const road = createRoadQuery(network)
        for (const v of vehicles) {
            const corridor = network.corridors[v.corridor]
            const half = (corridor?.width ?? 0) / 2
            expect(Math.abs(v.lane)).toBeLessThanOrEqual(half - 0.5)
            // Mão direita: no sentido da via fica à direita (+), no contrário, à esquerda (-).
            expect(Math.sign(v.lane)).toBe(v.forward ? 1 : -1)
            expect(Math.hypot(v.dx, v.dz)).toBeCloseTo(1, 5)
            expect(v.phase).toBeGreaterThanOrEqual(0)
            expect(v.phase).toBeLessThan(v.length)
            for (const t of [0, 0.5]) {
                const s = (v.phase + t * v.length) % v.length
                // O eixo do trecho reto pode se afastar um pouco da curva da via.
                expect(road.gap(v.x + v.dx * s, v.z + v.dz * s)).toBeLessThan(0.5)
            }
        }
    })

    it('nunca começa sobreposto: a folga na faixa cobre o comprimento dos veículos', () => {
        const lanes = new Map<string, Vehicle[]>()
        for (const v of vehicles) {
            const key = [v.corridor, v.x.toFixed(2), v.z.toFixed(2), v.dx.toFixed(3), v.dz.toFixed(3)].join('|')
            const list = lanes.get(key)
            if (list) list.push(v)
            else lanes.set(key, [v])
        }
        for (const list of lanes.values()) {
            const sorted = [...list].sort((a, b) => a.phase - b.phase)
            // Todos da faixa têm a mesma velocidade: a folga de hoje vale para sempre.
            expect(new Set(sorted.map((v) => v.speed)).size).toBe(1)
            sorted.forEach((v, i) => {
                const next = sorted[(i + 1) % sorted.length]
                if (!next || next === v) return
                const gap = (next.phase - v.phase + v.length) % v.length
                const needed = ((v.bus ? 11.7 : 4.3) + (next.bus ? 11.7 : 4.3)) / 2 + 2
                expect(gap).toBeGreaterThan(needed)
            })
        }
    })

    it('não quebra sem vias nem em ruas curtas', () => {
        expect(planTraffic(buildNetwork([]))).toEqual([])
        const tiny = buildNetwork([{ width: 6, line: [0, 0, 20, 0] }])
        expect(planTraffic(tiny)).toEqual([])
    })
})

describe('malhas dos veículos', () => {
    it.each([
        ['carro', carMesh(), 30],
        ['ônibus', busMesh(), 30],
    ])('%s tem normais unitárias e vidro marcado', (_, mesh, triangles) => {
        expect(mesh.position.length / 9).toBe(triangles)
        for (let i = 0; i < mesh.normal.length; i += 3)
            expect(Math.hypot(mesh.normal[i] ?? 0, mesh.normal[i + 1] ?? 0, mesh.normal[i + 2] ?? 0)).toBeCloseTo(1, 5)
        expect(mesh.glass.some((g) => g === 1)).toBe(true)
        expect(mesh.glass.some((g) => g === 0)).toBe(true)
    })
})

describe('camada de tráfego', () => {
    it('usa três desenhos instanciados e libera tudo ao descartar', () => {
        const noise = noiseTexture()
        const layer = createTraffic(network, { uTime: { value: 0 }, uNoise: { value: noise } }, focus)
        const meshes = layer.object.children as unknown as { geometry: InstancedBufferGeometry; material: { dispose(): void } }[]
        expect(meshes).toHaveLength(3)
        const counts = meshes.map((mesh) => mesh.geometry.instanceCount)
        // Carros, ônibus e luzes (um quadro de luzes por veículo).
        expect((counts[0] ?? 0) + (counts[1] ?? 0)).toBe(layer.vehicles.length)
        expect(counts[2]).toBe(layer.vehicles.length)
        let freed = 0
        for (const mesh of meshes) mesh.geometry.addEventListener('dispose', () => freed++)
        const camera = new PerspectiveCamera(70)
        layer.update?.({ position: { x: 0, y: 2, z: 0 }, camera, time: 0 })
        layer.dispose()
        expect(freed).toBe(3)
        noise.dispose()
    })

    it('espalha os veículos já no instante zero, que é o da cena parada', () => {
        const initial = vehicles.map((v) => v.phase)
        expect(new Set(initial).size).toBeGreaterThan(vehicles.length * 0.95)
    })
})
