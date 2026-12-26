import { type ActiveWeb } from '@guess-my-move/swing'
import { DataTexture, type Mesh, type PerspectiveCamera, ShaderMaterial, Vector2, Vector3, type WebGLRenderer } from 'three'
import { describe, expect, it, vi } from 'vitest'

import { NIGHT_OUTPUT, type NightUniforms } from './atmosphere.js'
import { LAUNCH_MS, RIBBON_SEGMENTS, createWebs } from './webs.js'

const uniforms = (): NightUniforms => ({ uTime: { value: 0 }, uNoise: { value: new DataTexture() } })
const web = (extra: Partial<ActiveWeb> = {}): ActiveWeb => ({
    anchor: { x: 10, y: 80, z: -40 },
    length: 50,
    side: 1,
    ...extra,
})
const wrist = new Vector3(0.5, 1.4, 0.6)
const uniformOf = <T>(mesh: Mesh, name: string): T => {
    const entry = (mesh.material as ShaderMaterial).uniforms[name]
    if (!entry) throw new Error(`uniform ${name} ausente`)
    return entry.value as T
}

function setup() {
    const clock = { now: 1000 }
    const night = uniforms()
    const webs = createWebs(night, () => clock.now)
    const meshes = webs.object.children as Mesh[]
    // Ordem de criação: fita e explosão de cada lado.
    const ribbon = (slot: number) => meshes[slot * 2]
    const burst = (slot: number) => meshes[slot * 2 + 1]
    const value = (mesh: Mesh, name: string) => uniformOf<number>(mesh, name)
    return { clock, night, webs, meshes, ribbon, burst, value }
}

describe('createWebs', () => {
    it('cria uma fita e uma explosão por lado, escondidas, com geometria compartilhada', () => {
        const { meshes, ribbon, burst } = setup()
        expect(meshes).toHaveLength(6)
        expect(meshes.every((mesh) => !mesh.visible && !mesh.frustumCulled)).toBe(true)
        expect(ribbon(0).geometry).toBe(ribbon(2).geometry)
        expect(burst(0).geometry).toBe(burst(1).geometry)
        const position = ribbon(0).geometry.getAttribute('position')
        expect(position.count).toBe((RIBBON_SEGMENTS + 1) * 2)
        expect(ribbon(0).geometry.getIndex()?.count).toBe(RIBBON_SEGMENTS * 6)
        expect(Array.from(position.array).every(Number.isFinite)).toBe(true)
    })

    it('desenha por último e com mistura pré-multiplicada, sem escrever profundidade', () => {
        const { meshes, night } = setup()
        for (const mesh of meshes) {
            const material = mesh.material as ShaderMaterial
            expect(material.transparent).toBe(true)
            expect(material.depthWrite).toBe(false)
            expect(material.depthTest).toBe(true)
            expect(material.premultipliedAlpha).toBe(true)
            expect(material.fog).toBe(false)
            expect(mesh.renderOrder).toBeGreaterThan(11)
            expect(material.uniforms.uTime).toBe(night.uTime)
            expect(material.fragmentShader).toContain('nightGrade')
            expect(material.fragmentShader).toContain(NIGHT_OUTPUT.trim().split('\n')[0] ?? '')
        }
    })

    it('não deixa depuração nos shaders', () => {
        const { meshes } = setup()
        for (const mesh of meshes) {
            const { vertexShader, fragmentShader } = mesh.material as ShaderMaterial
            for (const source of [vertexShader, fragmentShader]) {
                expect(source).not.toMatch(/DBG|console\./)
                expect(source).not.toMatch(/gl_FragColor = vec4\([^r]/)
            }
        }
    })

    it('mostra a fita do pulso à âncora e a explosão só depois do lançamento', () => {
        const { clock, webs, ribbon, burst, value } = setup()
        webs.show(2, web(), wrist)
        expect(ribbon(2).visible).toBe(true)
        expect(burst(2).visible).toBe(false)
        expect(value(ribbon(2), 'uLaunch')).toBe(0)
        expect(uniformOf<Vector3>(ribbon(2), 'uFrom').toArray()).toEqual([0.5, 1.4, 0.6])
        expect(uniformOf<Vector3>(ribbon(2), 'uTo').toArray()).toEqual([10, 80, -40])

        clock.now += LAUNCH_MS / 2
        webs.show(2, web(), wrist)
        const half = value(ribbon(2), 'uLaunch')
        expect(half).toBeGreaterThan(0.5)
        expect(half).toBeLessThan(1)
        expect(burst(2).visible).toBe(false)

        clock.now += LAUNCH_MS
        webs.show(2, web(), wrist)
        expect(value(ribbon(2), 'uLaunch')).toBe(1)
        clock.now += 20
        webs.show(2, web(), wrist)
        expect(burst(2).visible).toBe(true)
        expect(value(burst(2), 'uPop')).toBeGreaterThan(0)
    })

    it('chega à âncora em 90 ms, mesmo com o tempo da cena parado (movimento reduzido)', () => {
        const { clock, night, webs, ribbon, value } = setup()
        night.uTime.value = 0
        webs.show(0, web(), wrist)
        clock.now += 90
        webs.show(0, web(), wrist)
        expect(night.uTime.value).toBe(0)
        expect(value(ribbon(0), 'uLaunch')).toBe(1)
    })

    it('teia presa no céu não tem explosão', () => {
        const { clock, webs, ribbon, burst } = setup()
        webs.show(1, web({ virtual: true }), wrist)
        clock.now += 500
        webs.show(1, web({ virtual: true }), wrist)
        expect(ribbon(1).visible).toBe(true)
        expect(burst(1).visible).toBe(false)
    })

    it('lança de novo quando a âncora muda, mas não quando só o pulso se mexe', () => {
        const { clock, webs, ribbon, value } = setup()
        webs.show(0, web(), wrist)
        clock.now += 200
        webs.show(0, web(), wrist.clone().add(new Vector3(0.3, 0, 0)))
        expect(value(ribbon(0), 'uLaunch')).toBe(1)
        webs.show(0, web({ anchor: { x: -30, y: 60, z: -90 } }), wrist)
        expect(value(ribbon(0), 'uLaunch')).toBe(0)
    })

    it('solta de uma vez, sem teia fantasma, e lança de novo ao prender', () => {
        const { clock, webs, ribbon, burst, value } = setup()
        webs.show(0, web(), wrist)
        clock.now += 300
        webs.show(0, web(), wrist)
        expect(burst(0).visible).toBe(true)
        webs.show(0, undefined, wrist)
        expect(ribbon(0).visible).toBe(false)
        expect(burst(0).visible).toBe(false)
        clock.now += 50
        webs.show(0, web(), wrist)
        expect(value(ribbon(0), 'uLaunch')).toBe(0)
    })

    it('os três lados são independentes e lado inexistente é ignorado', () => {
        const { webs, ribbon } = setup()
        webs.show(0, web(), wrist)
        webs.show(7, web(), wrist)
        webs.show(-1, web(), wrist)
        expect([0, 1, 2].map((slot) => ribbon(slot).visible)).toEqual([true, false, false])
    })

    it('puxando, a tensão sobe suave até esticar; solta, volta a relaxar', () => {
        const { clock, webs, ribbon, value } = setup()
        webs.show(2, web(), wrist)
        expect(value(ribbon(2), 'uTension')).toBe(0)
        const readings: number[] = []
        for (let i = 0; i < 12; i++) {
            clock.now += 16
            webs.show(2, web({ pulling: true }), wrist)
            readings.push(value(ribbon(2), 'uTension'))
        }
        expect(readings[0]).toBeGreaterThan(0)
        expect(readings[0]).toBeLessThan(0.5)
        expect(readings.every((tension, i) => i === 0 || tension >= (readings[i - 1] ?? 0))).toBe(true)
        expect(readings.at(-1)).toBeGreaterThan(0.9)
        for (let i = 0; i < 20; i++) {
            clock.now += 16
            webs.show(2, web({ pulling: false }), wrist)
        }
        expect(value(ribbon(2), 'uTension')).toBeLessThan(0.05)
    })

    it('já nasce esticada quando o punho está fechado ao lançar', () => {
        const { webs, ribbon, value } = setup()
        webs.show(0, web({ pulling: true }), wrist)
        expect(value(ribbon(0), 'uTension')).toBe(1)
    })

    it('reaproveita os mesmos vetores a cada quadro (sem alocar)', () => {
        const { clock, webs, ribbon } = setup()
        webs.show(0, web(), wrist)
        const from = uniformOf<Vector3>(ribbon(0), 'uFrom')
        const to = uniformOf<Vector3>(ribbon(0), 'uTo')
        for (let i = 0; i < 5; i++) {
            clock.now += 16
            webs.show(0, web(), wrist)
        }
        expect(uniformOf<Vector3>(ribbon(0), 'uFrom')).toBe(from)
        expect(uniformOf<Vector3>(ribbon(0), 'uTo')).toBe(to)
    })

    it('guarda o tamanho do quadro antes de desenhar, para a largura mínima em pixels', () => {
        const { meshes } = setup()
        const renderer = {
            getDrawingBufferSize: (target: Vector2) => target.set(1920, 1080),
        } as unknown as WebGLRenderer
        const camera = {} as PerspectiveCamera
        for (const mesh of meshes) {
            mesh.onBeforeRender(renderer, undefined as never, camera, mesh.geometry, mesh.material as ShaderMaterial, undefined as never)
        }
        const viewport = uniformOf<Vector2>(meshes[0], 'uViewport')
        expect(viewport.toArray()).toEqual([1920, 1080])
        // O mesmo vetor serve a todas as fitas e explosões.
        expect(uniformOf<Vector2>(meshes[5], 'uViewport')).toBe(viewport)
    })

    it('libera geometrias e materiais', () => {
        const { webs, meshes } = setup()
        const geometries = new Set(meshes.map((mesh) => mesh.geometry))
        const spies = [...geometries].map((geometry) => vi.spyOn(geometry, 'dispose'))
        const materials = meshes.map((mesh) => vi.spyOn(mesh.material as ShaderMaterial, 'dispose'))
        webs.dispose()
        expect(spies).toHaveLength(2)
        for (const spy of [...spies, ...materials]) expect(spy).toHaveBeenCalledTimes(1)
    })

    it('usa o relógio do navegador quando nenhum é informado', () => {
        const webs = createWebs(uniforms())
        webs.show(0, web(), wrist)
        expect((webs.object.children[0] as Mesh).visible).toBe(true)
        webs.dispose()
    })
})
