import { type PerspectiveCamera, type Mesh, ShaderMaterial, CylinderGeometry, DataTexture, Vector3 } from 'three'
import { describe, expect, it, vi } from 'vitest'

import { NIGHT_OUTPUT, SUNSET, type NightUniforms } from './atmosphere.js'
import { SKYLINE_LANDMARKS, SKYLINE_RADIUS, createSkyline } from './skyline.js'

const uniforms = (): NightUniforms => ({ uTime: { value: 0 }, uNoise: { value: new DataTexture() } })
const frame = (x: number, y: number, z: number) => ({
    position: { x, y, z },
    camera: { position: new Vector3(x, y, z) } as PerspectiveCamera,
    time: 0,
})
const degrees = (radians: number) => (radians * 180) / Math.PI

describe('createSkyline', () => {
    it('é um cilindro aberto de raio 1700 que desce abaixo do chão e passa da altura da cidade', () => {
        const layer = createSkyline(uniforms())
        const mesh = layer.object as Mesh
        const geometry = mesh.geometry as CylinderGeometry
        expect(geometry.parameters.radiusTop).toBe(SKYLINE_RADIUS)
        expect(geometry.parameters.openEnded).toBe(true)
        geometry.computeBoundingBox()
        const box = geometry.boundingBox
        // Posição do mundo: a base fica bem abaixo do chão (sem vão em nenhuma altitude).
        expect((box?.min.y ?? 0) + mesh.position.y).toBeLessThan(-800)
        expect((box?.max.y ?? 0) + mesh.position.y).toBeGreaterThan(450)
        layer.dispose()
    })

    it('desenha depois do céu, com teste de profundidade e sem escrevê-la', () => {
        const night = uniforms()
        const layer = createSkyline(night)
        const mesh = layer.object as Mesh
        const material = mesh.material as ShaderMaterial
        expect(mesh.renderOrder).toBeGreaterThan(10)
        expect(mesh.frustumCulled).toBe(false)
        expect(material.depthTest).toBe(true)
        expect(material.depthWrite).toBe(false)
        expect(material.transparent).toBe(true)
        expect(material.fog).toBe(false)
        expect(material.uniforms.uTime).toBe(night.uTime)
        expect(material.uniforms.uNoise).toBe(night.uNoise)
        expect(material.fragmentShader).toContain('nightGrade')
        expect(material.fragmentShader).toContain('hazeTone')
        expect(material.fragmentShader).toContain(NIGHT_OUTPUT.trim().split('\n')[0] ?? '')
        expect(material.fragmentShader).not.toMatch(/DBG|console\./)
        layer.dispose()
    })

    it('acompanha a câmera só em x e z', () => {
        const layer = createSkyline(uniforms())
        const mesh = layer.object as Mesh
        const baseY = mesh.position.y
        layer.update?.(frame(120, 5, -40))
        expect(mesh.position.toArray()).toEqual([120, baseY, -40])
        layer.update?.(frame(-300, 380, 910))
        expect(mesh.position.toArray()).toEqual([-300, baseY, 910])
        layer.dispose()
    })

    it('a base nunca sobe com a altitude: subir mostra o horizonte mais baixo', () => {
        const layer = createSkyline(uniforms())
        const mesh = layer.object as Mesh
        layer.update?.(frame(0, 2, 0))
        const low = mesh.position.y
        layer.update?.(frame(0, 400, 0))
        expect(mesh.position.y).toBe(low)
        layer.dispose()
    })

    it('posiciona os marcos como na capa', () => {
        // Azimute como no cilindro: x = sen, z = cos; -Z é π e a esquerda de quem olha -Z passa de π.
        const { tvTower, bridge, spire } = SKYLINE_LANDMARKS
        const tvLeft = degrees(tvTower - Math.PI)
        expect(tvLeft).toBeGreaterThan(3)
        expect(tvLeft).toBeLessThan(20)
        const bridgeRight = degrees(Math.PI - bridge)
        expect(bridgeRight).toBeGreaterThanOrEqual(35)
        expect(bridgeRight).toBeLessThanOrEqual(45)
        // A agulha fica do lado oposto: além de 90° de -Z.
        expect(Math.abs(degrees(Math.PI - spire))).toBeGreaterThan(90)
        // A torre de TV fica perto do poente, como na capa.
        const sunset = (Math.atan2(SUNSET.x, SUNSET.z) + 2 * Math.PI) % (2 * Math.PI)
        expect(Math.abs(degrees(tvTower - sunset))).toBeLessThan(25)
    })

    it('os marcos entram no shader nos mesmos azimutes', () => {
        const material = (createSkyline(uniforms()).object as Mesh).material as ShaderMaterial
        for (const angle of Object.values(SKYLINE_LANDMARKS)) {
            expect(material.fragmentShader).toContain((angle * SKYLINE_RADIUS).toFixed(2))
        }
        // Torre de TV, ponte e agulha estão desenhadas.
        for (const name of ['tvTower(', 'bridge(', 'needleTower(']) expect(material.fragmentShader).toContain(name)
    })

    it('libera geometria e material', () => {
        const layer = createSkyline(uniforms())
        const mesh = layer.object as Mesh
        const geometry = vi.spyOn(mesh.geometry, 'dispose')
        const material = vi.spyOn(mesh.material as ShaderMaterial, 'dispose')
        layer.dispose()
        expect(geometry).toHaveBeenCalledTimes(1)
        expect(material).toHaveBeenCalledTimes(1)
    })
})
