import { type City, createCityIndex } from '@guess-my-move/swing'
import { type InstancedMesh, PerspectiveCamera, type Texture } from 'three'
import { describe, expect, it } from 'vitest'

import midtown from '../../../public/swing/midtown.json?raw'
import { noiseTexture } from './atmosphere.js'
import {
    LAMP_HEIGHT,
    type Lamp,
    type StreetLifePlan,
    SECTOR_HIDE,
    SECTOR_SIZE,
    createStreetLife,
    lampBearing,
    lampGeometry,
    leafTexture,
    planStreetLife,
    treeGeometry,
} from './streetLife.js'
import { buildNetwork, createRoadQuery, crossingClearance } from './streetNetwork.js'

const city = JSON.parse(midtown) as City
const index = createCityIndex(city)
const network = buildNetwork(city.roads)
const plan = planStreetLife(network, index)
const road = createRoadQuery(network)

function bytesOf(value: StreetLifePlan): Uint8Array {
    const numbers = [
        ...value.lamps.flatMap((l) => [l.x, l.z, l.yaw, l.s]),
        ...value.trees.flatMap((t) => [t.x, t.z, t.radius, t.height, t.yaw, t.jacaranda ? 1 : 0, t.seed, t.s]),
    ]
    return new Uint8Array(Float64Array.from(numbers).buffer)
}

describe('postes e árvores', () => {
    it('têm quantidade plausível e variada', () => {
        expect(plan.lamps.length).toBeGreaterThan(300)
        expect(plan.lamps.length).toBeLessThan(2000)
        expect(plan.trees.length).toBeGreaterThan(1000)
        expect(plan.trees.length).toBeLessThan(6000)
        const purple = plan.trees.filter((tree) => tree.jacaranda).length / plan.trees.length
        expect(purple).toBeGreaterThan(0.12)
        expect(purple).toBeLessThan(0.3)
        for (const tree of plan.trees) {
            expect(tree.radius).toBeGreaterThanOrEqual(4.2)
            expect(tree.radius).toBeLessThanOrEqual(6.6)
            expect(tree.height).toBeGreaterThanOrEqual(8.5)
            expect(tree.height).toBeLessThanOrEqual(12.5)
        }
    })

    it('são determinísticos, byte a byte', () => {
        expect(bytesOf(planStreetLife(network, index))).toEqual(bytesOf(plan))
    })

    it('nunca ficam dentro de prédio nem sobre o asfalto', () => {
        for (const lamp of plan.lamps) {
            expect(index.clearance(lamp.x, lamp.z, 3)).toBeGreaterThanOrEqual(1.2)
            // O poste fica na calçada, fora do asfalto de qualquer via.
            expect(road.gap(lamp.x, lamp.z)).toBeGreaterThanOrEqual(0.8)
        }
        for (const tree of plan.trees) {
            expect(index.clearance(tree.x, tree.z, 4)).toBeGreaterThanOrEqual(2.6)
            expect(road.gap(tree.x, tree.z)).toBeGreaterThanOrEqual(1.8)
            expect(network.corridors[tree.corridor]?.width).toBeGreaterThanOrEqual(8)
            expect(crossingClearance(network, tree.corridor, tree.s)).toBeGreaterThanOrEqual(8)
        }
    })

    it('o braço do poste aponta para a rua', () => {
        for (const lamp of plan.lamps.slice(0, 200)) {
            const head = { x: lamp.x + Math.cos(lamp.yaw) * 2, z: lamp.z - Math.sin(lamp.yaw) * 2 }
            expect(road.gap(head.x, head.z)).toBeLessThan(road.gap(lamp.x, lamp.z))
        }
    })

    it('mantém os postes no ritmo que o chão usa para as manchas de luz', () => {
        for (const lamp of plan.lamps) expect((lamp.s - 10) / 28).toBeCloseTo(Math.round((lamp.s - 10) / 28), 5)
    })
})

describe('lâmpada de cada árvore', () => {
    const lamp = (x: number, z: number, yaw = 0): Lamp => ({ x, z, yaw, corridor: 0, s: 0 })

    it('guarda a distância na parte inteira e o ângulo na fração', () => {
        const value = lampBearing({ x: 0, z: 0 }, [lamp(-40, 0), lamp(0, 10, Math.PI / 2)])
        const away = Math.floor(value), turn = (value % 1) * Math.PI * 2
        expect(away).toBeLessThan(12)
        expect(Math.sin(turn)).toBeCloseTo(1, 1)
    })

    it('fica longe demais para iluminar quando a via não tem poste', () => {
        expect(lampBearing({ x: 0, z: 0 })).toBe(60)
    })
})

describe('geometrias e textura', () => {
    it('o poste é fino e a árvore cabe no orçamento de triângulos', () => {
        const lamp = lampGeometry()
        expect((lamp.index?.count ?? 0) / 3).toBeLessThan(60)
        expect(lamp.getAttribute('aCorner')).toBeDefined()
        lamp.computeBoundingBox()
        expect(lamp.boundingBox?.max.y).toBeGreaterThanOrEqual(LAMP_HEIGHT - 0.5)
        const tree = treeGeometry()
        expect((tree.index?.count ?? 0) / 3).toBeLessThan(100)
        expect(tree.getAttribute('aLobe')).toBeDefined()
        // Copa mais larga do que alta, e com cartões acima do tronco.
        tree.computeBoundingBox()
        const box = tree.boundingBox
        expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeGreaterThan(9)
        expect(box?.max.y).toBeLessThanOrEqual(13)
    })

    it('a folhagem pintada é meio vazada e tem mipmaps', () => {
        const texture = leafTexture(64)
        const data = (texture.image as { data: Uint8Array }).data
        let opaque = 0
        for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 0) > 0) opaque++
        const coverage = opaque / (data.length / 4)
        expect(coverage).toBeGreaterThan(0.3)
        expect(coverage).toBeLessThan(0.9)
        expect(texture.generateMipmaps).toBe(true)
        texture.dispose()
    })
})

describe('setores', () => {
    function build() {
        const noise = noiseTexture()
        const layer = createStreetLife(network, index, { uTime: { value: 0 }, uNoise: { value: noise } })
        const meshes = layer.object.children as InstancedMesh[]
        return { layer, meshes, noise }
    }
    const frame = (x: number, y: number, z: number) => {
        const camera = new PerspectiveCamera(60, 1.5, 0.3, 2200)
        camera.position.set(x, y, z)
        return { position: { x, y, z }, camera, time: 0 }
    }

    it('cada setor tem esfera que contém todas as instâncias e cabe em ~200 m', () => {
        const { layer, meshes, noise } = build()
        expect(meshes.length).toBeGreaterThan(10)
        const matrix = new Float32Array(16)
        for (const mesh of meshes) {
            const sphere = mesh.boundingSphere
            expect(sphere).not.toBeNull()
            const array = mesh.instanceMatrix.array
            for (let i = 0; i < mesh.count; i++) {
                for (let k = 0; k < 16; k++) matrix[k] = array[i * 16 + k] ?? 0
                const d = Math.hypot((matrix[12] ?? 0) - (sphere?.center.x ?? 0), (matrix[13] ?? 0) - (sphere?.center.y ?? 0), (matrix[14] ?? 0) - (sphere?.center.z ?? 0))
                expect(d).toBeLessThanOrEqual((sphere?.radius ?? 0) + 1e-3)
            }
            expect(sphere?.radius).toBeLessThan(SECTOR_SIZE * 1.6 + 20)
        }
        layer.dispose()
        noise.dispose()
    })

    it('esconde os setores além de ~650 m e os mostra de volta ao chegar perto', () => {
        const { layer, meshes, noise } = build()
        layer.update?.(frame(-20, 30, 250))
        const near = meshes.filter((mesh) => mesh.visible)
        expect(near.length).toBeGreaterThan(0)
        expect(near.length).toBeLessThan(meshes.length)
        for (const mesh of meshes) {
            // A esfera do desenho tem folga para os reflexos; a distância usa só os postes e árvores.
            const reach = mesh.boundingSphere?.radius ?? 0
            mesh.computeBoundingSphere()
            const sphere = mesh.boundingSphere
            expect(reach).toBeGreaterThanOrEqual(sphere?.radius ?? 0)
            const d = Math.hypot((sphere?.center.x ?? 0) + 20, (sphere?.center.y ?? 0) - 30, (sphere?.center.z ?? 0) - 250) - (sphere?.radius ?? 0)
            expect(mesh.visible).toBe(d < SECTOR_HIDE)
        }
        layer.update?.(frame(9000, 30, 9000))
        expect(meshes.every((mesh) => !mesh.visible)).toBe(true)
        expect(layer.sectors.every((sector) => !sector.visible)).toBe(true)
        layer.update?.(frame(-20, 30, 250))
        expect(meshes.filter((mesh) => mesh.visible)).toHaveLength(near.length)
        layer.dispose()
        noise.dispose()
    })

    it('libera malhas, texturas e materiais', () => {
        const { layer, meshes, noise } = build()
        const freed: unknown[] = []
        const first = meshes[0]
        const geometries = new Set(meshes.map((mesh) => mesh.geometry))
        const materials = new Set(meshes.map((mesh) => mesh.material))
        const textures = new Set<Texture>()
        for (const material of materials)
            for (const value of Object.values((material as unknown as { uniforms: Record<string, { value: unknown }> }).uniforms))
                if ((value.value as Texture | undefined)?.isTexture && value.value !== noise) textures.add(value.value as Texture)
        for (const resource of [...geometries, ...materials, ...textures]) (resource as Texture).addEventListener('dispose', () => freed.push(resource))
        const instances = new Set<InstancedMesh>()
        for (const mesh of meshes) mesh.addEventListener('dispose', () => instances.add(mesh))
        layer.dispose()
        expect(first).toBeDefined()
        expect(freed.length).toBe(geometries.size + materials.size + textures.size)
        expect(textures.size).toBe(1)
        expect(instances.size).toBe(meshes.length)
        noise.dispose()
    })
})
