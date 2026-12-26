import { type City, createCityIndex, findSpawn } from '@guess-my-move/swing'
import { type BufferGeometry, type InstancedMesh, type Material, type Mesh, PerspectiveCamera, type Texture } from 'three'
import { describe, expect, it } from 'vitest'

import midtown from '../../../public/swing/midtown.json?raw'
import { type NightUniforms, noiseTexture } from './atmosphere.js'
import { createStreets } from './streets.js'

const city = JSON.parse(midtown) as City
const index = createCityIndex(city)

function setup() {
    const noise = noiseTexture()
    const uniforms: NightUniforms = { uTime: { value: 0 }, uNoise: { value: noise } }
    return { uniforms, noise }
}

/** Percorre a cena e devolve as malhas visíveis (um pai invisível esconde os filhos). */
function visibleMeshes(root: { children: readonly unknown[]; visible?: boolean }): Mesh[] {
    const out: Mesh[] = []
    const walk = (node: { children: readonly unknown[]; visible?: boolean; isMesh?: boolean }) => {
        if (node.visible === false) return
        if (node.isMesh) out.push(node as unknown as Mesh)
        for (const child of node.children) walk(child as typeof node)
    }
    walk(root)
    return out
}

function triangles(mesh: Mesh): number {
    const geometry = mesh.geometry as BufferGeometry & { instanceCount?: number }
    const per = (geometry.index?.count ?? geometry.getAttribute('position').count) / 3
    const instances = (mesh as InstancedMesh).isInstancedMesh
        ? (mesh as InstancedMesh).count
        : (geometry.instanceCount ?? 1)
    return per * (Number.isFinite(instances) ? instances : 1)
}

function frame(position: { x: number; y: number; z: number }, time = 0) {
    const camera = new PerspectiveCamera(60, 1.5, 0.3, 2200)
    camera.position.set(position.x, position.y, position.z)
    camera.updateMatrixWorld()
    return { position, camera, time }
}

describe('camada de ruas', () => {
    it('cabe nos orçamentos de desenho e é criada rápido', () => {
        const { uniforms, noise } = setup()
        const start = performance.now()
        const layer = createStreets(city, index, uniforms)
        const elapsed = performance.now() - start
        const spawn = findSpawn(index)
        layer.update?.(frame(spawn))
        const meshes = visibleMeshes(layer.object)
        const total = meshes.reduce((sum, mesh) => sum + triangles(mesh), 0)
        // Folga grande no tempo: a máquina de testes divide a CPU; a meta real é ~150 ms.
        expect(elapsed).toBeLessThan(1500)
        expect(meshes.length).toBeLessThanOrEqual(60)
        expect(total).toBeLessThanOrEqual(250_000)
        layer.dispose()
        noise.dispose()
    })

    it('esconde os setores distantes e mostra os próximos', () => {
        const { uniforms, noise } = setup()
        const layer = createStreets(city, index, uniforms)
        layer.update?.(frame({ x: 5000, y: 100, z: 5000 }))
        const far = visibleMeshes(layer.object).filter((mesh) => (mesh as InstancedMesh).isInstancedMesh)
        layer.update?.(frame(findSpawn(index)))
        const near = visibleMeshes(layer.object).filter((mesh) => (mesh as InstancedMesh).isInstancedMesh)
        expect(far).toHaveLength(0)
        expect(near.length).toBeGreaterThan(0)
        layer.dispose()
        noise.dispose()
    })

    it('nunca altera o relógio comum, que quem monta a cena controla', () => {
        const { uniforms, noise } = setup()
        const layer = createStreets(city, index, uniforms)
        uniforms.uTime.value = 7.5
        layer.update?.(frame(findSpawn(index), 0))
        expect(uniforms.uTime.value).toBe(7.5)
        layer.dispose()
        noise.dispose()
    })

    it('libera geometrias, materiais, texturas e instâncias ao descartar', () => {
        const { uniforms, noise } = setup()
        const layer = createStreets(city, index, uniforms)
        const disposed = new Set<unknown>()
        const watched = new Set<BufferGeometry | Material | Texture>()
        const watch = (resource: BufferGeometry | Material | Texture) => {
            if (watched.has(resource)) return
            watched.add(resource)
            resource.addEventListener('dispose', () => disposed.add(resource))
        }
        const instanced: InstancedMesh[] = []
        for (const mesh of visibleMeshes(layer.object)) {
            watch(mesh.geometry)
            for (const material of [mesh.material].flat()) {
                watch(material)
                for (const value of Object.values((material as { uniforms?: Record<string, { value: unknown }> }).uniforms ?? {}))
                    if ((value.value as Texture | undefined)?.isTexture && value.value !== noise) watch(value.value as Texture)
            }
            if ((mesh as InstancedMesh).isInstancedMesh) instanced.push(mesh as InstancedMesh)
        }
        // As instâncias liberam os buffers pelo próprio evento de descarte.
        const instancedDisposed = new Set<InstancedMesh>()
        for (const mesh of instanced) mesh.addEventListener('dispose', () => instancedDisposed.add(mesh))
        layer.dispose()
        expect(watched.size).toBeGreaterThan(5)
        for (const resource of watched) expect(disposed.has(resource)).toBe(true)
        expect(instancedDisposed.size).toBe(instanced.length)
        expect(disposed.has(noise)).toBe(false)
        noise.dispose()
    })
})
