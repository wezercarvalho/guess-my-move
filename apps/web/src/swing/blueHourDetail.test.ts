import { type City, createCityIndex, createSwingState } from '@guess-my-move/swing'
import {
    type BufferGeometry,
    type Material,
    type Object3D,
    DataTexture,
    PerspectiveCamera,
    ShaderMaterial,
} from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'

import midtown from '../../public/swing/midtown.json?raw'
import { createBlueHourScene } from './blueHourDetail.js'
import { type NightLayer } from './nightCity/atmosphere.js'
import * as buildings from './nightCity/buildings.js'
import * as sky from './nightCity/sky.js'
import * as skyline from './nightCity/skyline.js'
import * as streets from './nightCity/streets.js'
import * as webs from './nightCity/webs.js'

const city = JSON.parse(midtown) as City
const index = createCityIndex(city)

type Drawable = Object3D & { geometry: BufferGeometry; material: Material | Material[] }

function drawables(root: Object3D): Drawable[] {
    const found: Drawable[] = []
    root.traverse((object) => {
        if ('geometry' in object) found.push(object as Drawable)
    })
    return found
}

function shaders(root: Object3D): ShaderMaterial[] {
    return drawables(root)
        .flatMap(({ material }) => material)
        .filter((material) => material instanceof ShaderMaterial)
}

afterEach(() => {
    vi.restoreAllMocks()
})

describe('cena Hora azul', () => {
    it('divide o mesmo relógio entre todos os shaders e o congela com movimento reduzido', () => {
        const state = createSwingState({ x: 76, y: 90, z: 423 })
        let still = false
        const scene = createBlueHourScene(city, index, () => still)
        const clocks = new Set(
            shaders(scene.group)
                .map(({ uniforms }) => uniforms.uTime)
                .filter(Boolean),
        )
        expect(clocks.size).toBe(1)
        // Conta desde o primeiro quadro, não desde que a página abriu.
        const camera = new PerspectiveCamera()
        scene.update(state, camera, 90_000)
        expect([...clocks][0]).toEqual({ value: 0 })
        scene.update(state, camera, 90_012)
        expect([...clocks][0]).toEqual({ value: 12 })
        // A preferência pode mudar com o jogo aberto.
        still = true
        scene.update(state, camera, 90_013)
        expect([...clocks][0]).toEqual({ value: 0 })
        scene.dispose()
    })

    it('mantém o céu centrado na câmera', () => {
        const scene = createBlueHourScene(city, index)
        const camera = new PerspectiveCamera()
        camera.position.set(40, 95, -60)
        scene.update(createSwingState({ x: 40, y: 95, z: -60 }), camera, 1)
        expect(scene.group.children[0].position.toArray()).toEqual([40, 95, -60])
        scene.dispose()
    })

    it('libera cada geometria e material ao encerrar', () => {
        const scene = createBlueHourScene(city, index)
        const pending = new Set<BufferGeometry | Material>()
        for (const { geometry, material } of drawables(scene.group)) {
            for (const resource of [geometry, ...[material].flat()]) {
                pending.add(resource)
                resource.addEventListener('dispose', () => pending.delete(resource))
            }
        }
        expect(pending.size).toBeGreaterThan(10)
        scene.dispose()
        expect([...pending].map(({ type }) => type)).toEqual([])
    })

    it('desfaz o que já criou quando uma camada falha', () => {
        const pending = new Set<NightLayer>()
        const watch = (layer: NightLayer) => {
            pending.add(layer)
            const dispose = layer.dispose.bind(layer)
            vi.spyOn(layer, 'dispose').mockImplementation(() => {
                pending.delete(layer)
                dispose()
            })
            return layer
        }
        const { createSky } = sky, { createSkyline } = skyline, { createStreets } = streets, { createBuildings } = buildings
        vi.spyOn(sky, 'createSky').mockImplementation((...args) => watch(createSky(...args)))
        vi.spyOn(skyline, 'createSkyline').mockImplementation((...args) => watch(createSkyline(...args)))
        vi.spyOn(streets, 'createStreets').mockImplementation((...args) => watch(createStreets(...args)))
        vi.spyOn(buildings, 'createBuildings').mockImplementation((...args) => watch(createBuildings(...args)))
        const texture = vi.spyOn(DataTexture.prototype, 'dispose')
        let made = 0
        vi.spyOn(webs, 'createWebs').mockImplementation(() => {
            made = pending.size
            throw new Error('sem memória')
        })
        expect(() => createBlueHourScene(city, index)).toThrow('sem memória')
        expect(texture).toHaveBeenCalled()
        expect(made).toBe(4)
        expect(pending.size).toBe(0)
    })
})
