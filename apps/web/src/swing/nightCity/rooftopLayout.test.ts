import { type City } from '@guess-my-move/swing'
import { describe, expect, it } from 'vitest'

import midtown from '../../../public/swing/midtown.json?raw'
import { layoutRooftops } from './rooftopLayout.js'

const city = JSON.parse(midtown) as City

function inside(ring: readonly number[], x: number, z: number): boolean {
    let result = false
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [xi = 0, zi = 0] = ring.slice(i, i + 2), [xj = 0, zj = 0] = ring.slice(j, j + 2)
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) result = !result
    }
    return result
}

describe('peças dos telhados', () => {
    const items = layoutRooftops(city)

    it('apoia cada peça num telhado, com a base inteira dentro da pegada', () => {
        expect(items.length).toBeGreaterThan(200)
        for (const { x, y, z, size } of items) {
            const [w, , d] = size
            const corners = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([dx = 0, dz = 0]) => [x + dx / 2, z + dz / 2])
            expect(
                city.buildings.some(
                    ({ ring, height }) => height === y && corners.every(([cx = 0, cz = 0]) => inside(ring, cx, cz)),
                ),
            ).toBe(true)
        }
    })

    it('põe poucas torres vermelhas, só em prédios altos, e antenas acima de 45 m', () => {
        const towers = items.filter(({ kind }) => kind === 'tower')
        expect(towers.length).toBeGreaterThan(0)
        expect(towers.length).toBeLessThanOrEqual(15)
        for (const { y } of towers) expect(y).toBeGreaterThan(50)
        for (const { y } of items.filter(({ kind }) => kind === 'mast')) expect(y).toBeGreaterThan(45)
    })

    it('não põe equipamento em casinhas e quiosques', () => {
        const ring = [0, 0, 40, 0, 40, 40, 0, 40]
        expect(layoutRooftops({ buildings: [{ height: 7.9, ring }] })).toEqual([])
        expect(layoutRooftops({ buildings: [{ height: 8, ring }] }).length).toBeGreaterThan(0)
    })

    it('deixa vazio o telhado em que nada cabe', () => {
        expect(layoutRooftops({ buildings: [{ height: 20, ring: [0, 0, 1, 0, 1, 1, 0, 1] }] })).toEqual([])
    })
})
