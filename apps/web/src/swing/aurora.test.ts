import { describe, expect, it } from 'vitest'
import {
    createCityIndex,
    createOnlineTrainingCity,
    DEFAULT_SWING,
    findSpawn,
    pickAnchor,
} from '@guess-my-move/swing'
import { AURORA_MAP } from './aurora.js'

describe('Aurora: cenário procedural do Cooperativo', () => {
    it('oferece primeira âncora, parede larga, telhados e alturas variadas', () => {
        const city = createOnlineTrainingCity()
        const index = createCityIndex(city)
        const config = { ...DEFAULT_SWING, spawnHeight: AURORA_MAP.spawnHeight }
        const spawn = findSpawn(index, config)
        expect(index.resolve(spawn, 1)).toBeNull()
        expect(spawn).toEqual({ x: 0, y: 90, z: 0 })
        expect(pickAnchor(index, spawn, 0, Math.PI / 18)).not.toBeNull()
        expect(
            new Set(city.buildings.map((b) => b.height)).size,
        ).toBeGreaterThan(4)
        expect(index.supportHeight(-180, -90)).toBeGreaterThan(100)
        expect(
            index.raycast({ x: 0, y: 60, z: -80 }, { x: -1, y: 0, z: 0 }, 160)
                ?.kind,
        ).toBe('wall')
        expect(city.visual?.theme).toBe('aurora')
    })
    it('não contém dependência de mídia nem fonte remota', () => {
        expect(JSON.stringify(createOnlineTrainingCity())).not.toMatch(
            /https?:|\.png|\.jpg|\.glb/,
        )
        expect(createOnlineTrainingCity()).toEqual(createOnlineTrainingCity())
    })
})
