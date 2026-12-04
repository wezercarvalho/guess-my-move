import {
    type City,
    createCityIndex,
    createSwingState,
} from '@guess-my-move/swing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    type PerspectiveCamera,
    type Scene,
    BufferGeometry,
    Mesh,
    MeshBasicMaterial,
} from 'three'

import midtown from '../../public/swing/midtown.json?raw'
import {
    blueHourFacadeMaterial,
    blueHourStreetDetails,
} from './blueHourDetail.js'
import { createThreeRenderer } from './cityRenderer.js'

const gpu = vi.hoisted(() => ({
    render: vi.fn<(scene: Scene, camera: PerspectiveCamera) => void>(),
    dispose: vi.fn(),
}))

vi.mock('three', async (actual) => {
    const three = await actual<typeof import('three')>()
    return {
        ...three,
        WebGLRenderer: class {
            render = gpu.render
            dispose = gpu.dispose
            setPixelRatio = vi.fn()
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
    gpu.dispose.mockClear()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
        drawingContext() as unknown as CanvasRenderingContext2D,
    )
})
afterEach(() => vi.restoreAllMocks())

describe('renderização Hora azul', () => {
    it('mantém cena, câmera e geometria nas trocas, aplica a arte e libera os recursos', async () => {
        const renderer = createThreeRenderer(
            document.createElement('canvas'),
            city,
        )
        const state = createSwingState({ x: 76, y: 90, z: 423 })
        renderer.resize(1280, 800)
        renderer.render(state)
        const [scene, camera] = gpu.render.mock.calls[0]
        const walls = scene.children.find((object) => {
            if (!(object instanceof Mesh)) return false
            const geometry: unknown = object.geometry
            return (
                geometry instanceof BufferGeometry &&
                geometry.hasAttribute('facadeStyle')
            )
        })
        if (
            !(walls instanceof Mesh) ||
            !(walls.material instanceof MeshBasicMaterial)
        )
            throw new Error('Paredes ausentes')
        const geometry: unknown = walls.geometry
        const classic = walls.material
        expect(renderer.project?.({ x: 76, y: 110, z: 300 })?.behind).toBe(
            false,
        )

        await expect(renderer.setVisual?.('detailed')).resolves.toBe(true)
        expect(walls.material).not.toBe(classic)
        expect(walls.geometry).toBe(geometry)
        const detailed: unknown = walls.material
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
        expect(walls.material).toBe(classic)
        await expect(renderer.setVisual?.('detailed')).resolves.toBe(true)
        expect(walls.material).toBe(detailed)
        renderer.dispose()
        expect(gpu.dispose).toHaveBeenCalledOnce()
        await expect(renderer.setVisual?.('detailed')).resolves.toBe(false)
    })

    it('repete o detalhe nos setores próximos e oculta a decoração distante', () => {
        const detail = blueHourStreetDetails(city, createCityIndex(city))
        expect(detail.group.children.length).toBeGreaterThan(12)
        detail.update({ x: 76, y: 12, z: 423 })
        expect(detail.group.children.some((sector) => sector.visible)).toBe(
            true,
        )
        detail.update({ x: 76, y: 600, z: 423 })
        expect(detail.group.children.every((sector) => !sector.visible)).toBe(
            true,
        )
        detail.dispose()
    })

    it('libera a textura parcial quando o navegador recusa o segundo canvas', () => {
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
            .mockReturnValueOnce(
                drawingContext() as unknown as CanvasRenderingContext2D,
            )
            .mockReturnValueOnce(null)
        expect(() => blueHourFacadeMaterial()).toThrow('Canvas 2D indisponível')
    })
})
