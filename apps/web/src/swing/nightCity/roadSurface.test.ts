import { type City } from '@guess-my-move/swing'
import { describe, expect, it } from 'vitest'

import midtown from '../../../public/swing/midtown.json?raw'
import { buildGroundMeshes } from './roadSurface.js'
import { buildNetwork } from './streetNetwork.js'

const city = JSON.parse(midtown) as City

describe('malhas do chão', () => {
    const network = buildNetwork(city.roads)
    const { sidewalk, asphalt, plug } = buildGroundMeshes(network)

    it('têm índices válidos, uv em metros e uma altura por vértice', () => {
        for (const mesh of [sidewalk, asphalt, plug]) {
            const vertices = mesh.position.length / 3
            expect(vertices).toBeGreaterThan(0)
            expect(mesh.uv.length / 2).toBe(vertices)
            expect(mesh.info.length / 4).toBe(vertices)
            expect(mesh.lift.length).toBe(vertices)
            expect(mesh.index.every((i) => i >= 0 && i < vertices)).toBe(true)
            expect(mesh.position.every(Number.isFinite)).toBe(true)
        }
    })

    it('viram as faces para cima, salvo nas dobras das vias curvas', () => {
        for (const mesh of [sidewalk, asphalt, plug]) {
            let up = 0, total = 0
            for (let i = 0; i < mesh.index.length; i += 3) {
                const [a = 0, b = 0, c = 0] = mesh.index.slice(i, i + 3)
                const p = (k: number) => [mesh.position[k * 3] ?? 0, mesh.position[k * 3 + 2] ?? 0] as const
                const [ax, az] = p(a), [bx, bz] = p(b), [cx, cz] = p(c)
                // Em x, z com y para cima, o sentido anti-horário visto de cima dá área negativa.
                if ((bx - ax) * (cz - az) - (bz - az) * (cx - ax) <= 1e-6) up++
                total++
            }
            // O lado de dentro de uma curva fechada dobra a fita; o material é o mesmo e some.
            expect(up / total).toBeGreaterThan(0.93)
        }
    })

    it('o asfalto das vias largas fica acima do das estreitas e o cruzamento acima de ambos', () => {
        const maxAsphalt = Math.max(...asphalt.lift)
        const minPlug = Math.min(...plug.lift)
        const minSidewalk = Math.min(...sidewalk.lift), maxSidewalk = Math.max(...sidewalk.lift)
        expect(minPlug).toBeGreaterThan(maxAsphalt)
        expect(maxSidewalk).toBeLessThan(Math.min(...asphalt.lift))
        expect(minSidewalk).toBeGreaterThan(0)
    })
})
