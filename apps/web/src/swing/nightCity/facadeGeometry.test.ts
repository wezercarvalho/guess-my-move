import { type City } from '@guess-my-move/swing'
import { describe, expect, it } from 'vitest'

import midtown from '../../../public/swing/midtown.json?raw'
import { FACADE, LOBBY_HEIGHT, PARAPET_HEIGHT, PART, buildFacades, buildingSeed, facadeFamily } from './facadeGeometry.js'

const city = JSON.parse(midtown) as City
const square = [0, 0, 20, 0, 20, 20, 0, 20]
const reversed = [0, 0, 0, 20, 20, 20, 20, 0]

function at(data: Float32Array, index: number, width: number): number[] {
    return [...data.subarray(index * width, index * width + width)]
}

describe('fachadas do visual Detalhado', () => {
    it.each([
        ['anti-horária', square],
        ['horária', reversed],
    ])('vira as faces para fora com a pegada %s', (_, ring) => {
        const data = buildFacades({ buildings: [{ height: 40, ring }] })
        for (let i = 0; i < data.indices.length; i += 3) {
            const [a = 0, b = 0, c = 0] = data.indices.subarray(i, i + 3)
            if (at(data.info, a, 4)[3] !== 0) continue
            const [ax = 0, ay = 0, az = 0] = at(data.positions, a, 3)
            const [bx = 0, by = 0, bz = 0] = at(data.positions, b, 3)
            const [cx = 0, cy = 0, cz = 0] = at(data.positions, c, 3)
            const [nx = 0, , nz = 0] = at(data.normals, a, 3)
            const cross = [
                (by - ay) * (cz - az) - (bz - az) * (cy - ay),
                (bx - ax) * (cy - ay) - (by - ay) * (cx - ax),
            ]
            expect((cross[0] ?? 0) * nx + (cross[1] ?? 0) * nz).toBeGreaterThan(0)
            // A normal aponta do centro do prédio para a rua.
            expect((ax + bx - 20) * nx + (az + bz - 20) * nz).toBeGreaterThan(0)
        }
    })

    it('distribui janelas inteiras e mantém a parede no plano da colisão', () => {
        const before = JSON.stringify(city)
        const data = buildFacades(city)
        for (let i = 0; i < data.info.length / 4; i++) {
            const [, , roof = 0, part] = at(data.info, i, 4)
            const [, y = 0] = at(data.positions, i, 3)
            const [u = 0] = at(data.grid, i, 2)
            const [cell = 0, floor = 0, windows = 0] = at(data.size, i, 4)
            if (part !== 0) continue
            expect(y === 0 || Math.abs(y - roof - PARAPET_HEIGHT) < 1e-3).toBe(true)
            expect(cell).toBeGreaterThan(0)
            expect(floor).toBeGreaterThan(2.9)
            if (windows) expect(u === 0 || u === windows).toBe(true)
        }
        // Toda parede continua sobre uma aresta do mapa físico.
        const corners = new Set(city.buildings.flatMap(({ ring }) =>
            ring.flatMap((x, i) => (i % 2 ? [] : [`${Math.fround(x)},${Math.fround(ring[i + 1] ?? 0)}`]))))
        for (let i = 0; i < data.info.length / 4; i++) {
            if (data.info[i * 4 + 3] !== 0) continue
            expect(corners.has(`${data.positions[i * 3]},${data.positions[i * 3 + 2]}`)).toBe(true)
        }
        expect(JSON.stringify(city)).toBe(before)
    })

    it('deixa prédios menores que o térreo sem andares de janela', () => {
        const data = buildFacades({ buildings: [{ height: LOBBY_HEIGHT, ring: square }] })
        expect(data.size[3]).toBe(0)
        expect(data.size[1]).toBeGreaterThan(0)
    })

    it('mistura as quatro famílias em Midtown e reserva a grelha aos prédios baixos', () => {
        const families = new Set(
            city.buildings.map(({ height }, id) => facadeFamily(height, buildingSeed(id))),
        )
        expect(families).toEqual(new Set(Object.values(FACADE)))
        for (let id = 0; id < 200; id++) {
            expect(facadeFamily(120, buildingSeed(id))).not.toBe(FACADE.frame)
            expect(facadeFamily(12, buildingSeed(id))).not.toBe(FACADE.glass)
        }
    })

    it('é sempre a mesma cidade', () => {
        const [first, second] = [buildFacades(city), buildFacades(city)]
        // Um laço simples: o comparador do Vitest levaria segundos em vetores deste tamanho.
        for (const key of ['positions', 'info', 'indices'] as const) {
            expect(first[key]).toHaveLength(second[key].length)
            expect(first[key].findIndex((value, i) => value !== second[key][i])).toBe(-1)
        }
    })

    it('mantém colunas e vigas ao alcance da parede, sem alcançar o corpo do jogador', () => {
        const wall = 20
        const parts = new Set<number>()
        for (const height of [20, 80]) {
            const data = buildFacades({ buildings: Array.from({ length: 24 }, () => ({ height, ring: square })) })
            for (let i = 0; i < data.info.length / 4; i++) {
                parts.add(data.info[i * 4 + 3] ?? 0)
                const [x = 0, , z = 0] = at(data.positions, i, 3)
                // O corpo encosta com 1,7 m de raio: a decoração fica bem antes disso.
                expect(Math.max(-x, x - wall, -z, z - wall)).toBeLessThan(0.9)
            }
        }
        expect(parts).toEqual(new Set(Object.values(PART)))
    })

    it('dá relevo a toda família: pilares em todas, vigas só na grelha', () => {
        const parts = new Map<number, Set<number>>()
        const data = buildFacades(city)
        for (let i = 0; i < data.info.length; i += 4) {
            const family = data.info[i + 1] ?? 0
            parts.set(family, (parts.get(family) ?? new Set()).add(data.info[i + 3] ?? 0))
        }
        for (const family of [FACADE.glass, FACADE.ribbon, FACADE.homes]) {
            expect(parts.get(family)).toEqual(new Set([PART.wall, PART.rim, PART.column]))
        }
        expect(parts.get(FACADE.frame)).toEqual(new Set(Object.values(PART)))
    })

    it('não põe duas faces do relevo no mesmo plano, nem nas quinas', () => {
        // Faces verticais viradas para o mesmo lado, no mesmo plano e com área em comum, tremeriam.
        const data = buildFacades({ buildings: Array.from({ length: 12 }, () => ({ height: 20, ring: square })) })
        const faces: { key: string; along: [number, number]; high: [number, number] }[] = []
        for (let q = 0; q < data.info.length / 4; q += 4) {
            const [seed = 0, , , part = 0] = at(data.info, q, 4)
            const [nx = 0, ny = 0, nz = 0] = at(data.normals, q, 3)
            if (part < PART.column || ny) continue
            const corners = [0, 1, 2, 3].map((i) => at(data.positions, q + i, 3) as [number, number, number])
            const plane = corners[0][0] * nx + corners[0][2] * nz
            const along = corners.map(([x, , z]) => x * nz - z * nx), high = corners.map(([, y]) => y)
            faces.push({
                key: [seed, nx, nz, plane].map((value) => value.toFixed(3)).join(),
                along: [Math.min(...along), Math.max(...along)],
                high: [Math.min(...high), Math.max(...high)],
            })
        }
        expect(faces.length).toBeGreaterThan(100)
        const shared = (a: [number, number], b: [number, number]) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 1e-3
        const clashes = faces.flatMap((face, i) =>
            faces.slice(i + 1).filter((other) =>
                other.key === face.key && shared(face.along, other.along) && shared(face.high, other.high)))
        expect(clashes).toEqual([])
    })
})
