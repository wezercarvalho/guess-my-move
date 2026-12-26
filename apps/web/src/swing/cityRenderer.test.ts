import { type City, createSwingState } from '@guess-my-move/swing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    type Object3D,
    type PerspectiveCamera,
    type Scene,
    Fog,
    Mesh,
    MeshBasicMaterial,
    ShaderMaterial,
} from 'three'

import midtown from '../../public/swing/midtown.json?raw'
import { createThreeRenderer } from './cityRenderer.js'

const gpu = vi.hoisted(() => ({
    render: vi.fn<(scene: Scene, camera: PerspectiveCamera) => void>(),
    compile: vi.fn(),
    dispose: vi.fn(),
    setPixelRatio: vi.fn<(ratio: number) => void>(),
    info: { programs: [] as { program: string; isReady(): boolean }[] },
    linked: vi.fn((): boolean | null => true),
}))

vi.mock('three', async (actual) => {
    const three = await actual<typeof import('three')>()
    return {
        ...three,
        WebGLRenderer: class {
            render = gpu.render
            dispose = gpu.dispose
            compile = gpu.compile
            getContext = () => ({ LINK_STATUS: 0x8b82, getProgramParameter: gpu.linked })
            info = gpu.info
            setPixelRatio = gpu.setPixelRatio
            setSize = vi.fn()
        },
    }
})

function drawingContext() {
    const gradient = { addColorStop: vi.fn() }
    return {
        fillRect: vi.fn(),
        strokeRect: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        stroke: vi.fn(),
        save: vi.fn(),
        restore: vi.fn(),
        scale: vi.fn(),
        translate: vi.fn(),
        setLineDash: vi.fn(),
        fillText: vi.fn(),
        measureText: vi.fn(() => ({ width: 16 })),
        strokeText: vi.fn(),
        createLinearGradient: vi.fn(() => gradient),
        createRadialGradient: vi.fn(() => gradient),
        getImageData: (
            _x: number,
            _y: number,
            width: number,
            height: number,
        ) => ({
            data: new Uint8ClampedArray(width * height * 4).fill(255),
        }),
        putImageData: vi.fn(),
    }
}

const city = JSON.parse(midtown) as City

beforeEach(() => {
    gpu.render.mockClear()
    gpu.compile.mockReset()
    gpu.linked.mockReset().mockReturnValue(true)
    gpu.dispose.mockClear()
    gpu.setPixelRatio.mockClear()
    gpu.info.programs = []
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
        drawingContext() as unknown as CanvasRenderingContext2D,
    )
})
afterEach(() => vi.restoreAllMocks())

/** Cidade do Clássico: malhas com material básico direto na cena. */
function classicCity(scene: Scene): Object3D[] {
    return scene.children.filter(
        (object) =>
            object instanceof Mesh &&
            object.material instanceof MeshBasicMaterial &&
            object.material.vertexColors,
    )
}

function start() {
    const renderer = createThreeRenderer(document.createElement('canvas'), city)
    const state = createSwingState({ x: 76, y: 90, z: 423 })
    renderer.resize(1280, 800)
    renderer.render(state)
    const [scene, camera] = gpu.render.mock.calls[0]
    return { renderer, state, scene, camera }
}

describe('renderização Hora azul', () => {
    it('mantém cena e câmera nas trocas, alterna as duas cidades e libera os recursos', async () => {
        const { renderer, state, scene, camera } = start()
        const walls = classicCity(scene)
        const fog = scene.fog
        const size = scene.children.length
        expect(walls.length).toBeGreaterThan(0)
        expect(walls.every(({ visible }) => visible)).toBe(true)
        expect(renderer.project?.({ x: 76, y: 110, z: 300 })?.behind).toBe(
            false,
        )

        await expect(renderer.setVisual?.('detailed')).resolves.toBe(true)
        expect(gpu.compile).toHaveBeenCalledOnce()
        expect(walls.every(({ visible }) => !visible)).toBe(true)
        expect(scene.children).toHaveLength(size + 1)
        const detailed = scene.children.at(-1)
        expect(scene.fog).toBeInstanceOf(Fog)
        expect(scene.fog).not.toBe(fog)
        const anchor = { x: 90, y: 130, z: 380 }
        state.velocity = { x: 15, y: 4, z: -25 }
        state.webs = [{ side: 0, length: 60, anchor }]
        renderer.render(state)
        state.webs = [{ side: 0, length: 54, anchor, pulling: true }]
        renderer.render(state)
        state.webs = [{ side: 0, length: 60, anchor, virtual: true }]
        renderer.render(state)
        state.webs = []
        renderer.render(state)
        expect(gpu.render.mock.lastCall).toEqual([scene, camera])

        await expect(renderer.setVisual?.('classic')).resolves.toBe(true)
        expect(walls.every(({ visible }) => visible)).toBe(true)
        expect(scene.children).toHaveLength(size)
        expect(scene.fog).toBe(fog)
        await expect(renderer.setVisual?.('detailed')).resolves.toBe(true)
        expect(scene.children.at(-1)).toBe(detailed)
        expect(gpu.compile).toHaveBeenCalledOnce()
        renderer.dispose()
        expect(gpu.dispose).toHaveBeenCalledOnce()
        await expect(renderer.setVisual?.('detailed')).resolves.toBe(false)
    })

    it('mostra o Clássico enquanto a placa compila os shaders', async () => {
        const { renderer, scene } = start()
        let ready = false
        gpu.compile.mockImplementation(() => {
            gpu.info.programs = [{ program: 'nova', isReady: () => ready }]
        })
        const pending = renderer.setVisual?.('detailed')
        await vi.waitFor(() => expect(gpu.compile).toHaveBeenCalled(), 10_000)
        expect(classicCity(scene).every(({ visible }) => visible)).toBe(true)
        ready = true
        await expect(pending).resolves.toBe(true)
        expect(classicCity(scene).some(({ visible }) => visible)).toBe(false)
        renderer.dispose()
    })

    it('volta ao Clássico quando a placa recusa um shader, e deixa tentar de novo', async () => {
        const { renderer, scene } = start()
        const size = scene.children.length
        gpu.compile.mockImplementation(() => {
            gpu.info.programs = [{ program: 'nova', isReady: () => true }]
        })
        gpu.linked.mockReturnValueOnce(false)
        await expect(renderer.setVisual?.('detailed')).rejects.toThrow('shader')
        expect(classicCity(scene).every(({ visible }) => visible)).toBe(true)
        expect(scene.children).toHaveLength(size)
        // Contexto perdido responde nulo: não é recusa.
        gpu.info.programs = []
        gpu.linked.mockReturnValue(null)
        await expect(renderer.setVisual?.('detailed')).resolves.toBe(true)
        expect(gpu.compile).toHaveBeenCalledTimes(2)
        renderer.dispose()
    })

    it('segue a preferência de movimento reduzido com o jogo aberto', async () => {
        const motion = { matches: false }
        vi.stubGlobal('matchMedia', vi.fn(() => motion))
        const { renderer, state, scene } = start()
        let now = 0
        vi.spyOn(performance, 'now').mockImplementation(() => now)
        await renderer.setVisual?.('detailed')
        const clock = () => {
            let time: number | undefined
            scene.traverse((object) => {
                if (object instanceof Mesh && object.material instanceof ShaderMaterial) {
                    time ??= (object.material.uniforms.uTime as { value: number } | undefined)?.value
                }
            })
            return time
        }
        renderer.render(state)
        now = 5000
        renderer.render(state)
        expect(clock()).toBe(5)
        motion.matches = true
        renderer.render(state)
        expect(clock()).toBe(0)
        renderer.dispose()
        vi.unstubAllGlobals()
    })

    it('desenha a corda do Clássico entre o pulso e a âncora', () => {
        const { renderer, state, scene } = start()
        const visible = () => scene.children.filter((object) => object.visible)
        const before = visible().length
        state.webs = [{ side: 1, length: 60, anchor: { x: 90, y: 130, z: 380 } }]
        renderer.render(state)
        expect(visible()).toHaveLength(before + 1)
        state.webs = []
        renderer.render(state)
        expect(visible()).toHaveLength(before)
        renderer.dispose()
    })

    it('baixa a resolução só no Detalhado e a devolve ao voltar', async () => {
        const { renderer, state } = start()
        let now = 0
        vi.spyOn(performance, 'now').mockImplementation(() => (now += 40))
        const draw = (frames: number) => {
            for (let i = 0; i < frames; i++) renderer.render(state)
        }
        draw(200)
        expect(gpu.setPixelRatio.mock.calls).toEqual([[1]])
        await renderer.setVisual?.('detailed')
        draw(200)
        expect(gpu.setPixelRatio).toHaveBeenLastCalledWith(0.85)
        // Um ajuste pequeno da janela não descarta a medição; outro tamanho de tela, sim.
        renderer.resize(1290, 800)
        expect(gpu.setPixelRatio).toHaveBeenLastCalledWith(0.85)
        renderer.resize(640, 400)
        expect(gpu.setPixelRatio).toHaveBeenLastCalledWith(1)
        draw(200)
        expect(gpu.setPixelRatio).toHaveBeenLastCalledWith(0.85)
        await renderer.setVisual?.('classic')
        expect(gpu.setPixelRatio).toHaveBeenLastCalledWith(1)
        renderer.dispose()
    })
})
