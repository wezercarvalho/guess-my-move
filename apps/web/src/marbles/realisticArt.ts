import catEyeUrl from './art/realistic/cat-eye.webp?no-inline'
import glassUrl from './art/realistic/glass.webp?no-inline'
import groundUrl from './art/realistic/ground.webp?no-inline'
import ironUrl from './art/realistic/iron.webp?no-inline'
import milkUrl from './art/realistic/milk.webp?no-inline'
import { marblePlayerColor } from './playerColors.js'

export const MARBLE_STYLES = [
    { id: 'glass', label: 'Comum', url: glassUrl },
    { id: 'milk', label: 'Leiteira', url: milkUrl },
    { id: 'cat-eye', label: 'Olho de gato', url: catEyeUrl },
    { id: 'iron', label: 'Ferro', url: ironUrl },
] as const

export type MarbleStyle = (typeof MARBLE_STYLES)[number]['id']
export type MarbleGraphic = MarbleStyle | 'target' | 'opponent'

export interface RealisticArt {
    ground: HTMLImageElement
    shadow: HTMLCanvasElement
    marbles: Record<MarbleGraphic, CanvasImageSource>
}

async function loadImage(url: string): Promise<HTMLImageElement> {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
}

function createLayer(width: number, height: number) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas 2D indisponível')
    return { canvas, context }
}

function colorGlass(glass: HTMLImageElement, color: string): HTMLCanvasElement {
    const { naturalWidth: width, naturalHeight: height } = glass
    const { canvas, context } = createLayer(width, height)
    context.drawImage(glass, 0, 0)
    context.globalCompositeOperation = 'color'
    context.fillStyle = color
    context.fillRect(0, 0, width, height)
    context.globalCompositeOperation = 'destination-in'
    context.drawImage(glass, 0, 0)
    return canvas
}

function createShadow(): HTMLCanvasElement {
    const { canvas, context } = createLayer(96, 96)
    context.translate(48, 48)
    context.rotate(Math.PI / 4)
    context.scale(1, 0.58)
    const shade = context.createRadialGradient(-11, 0, 0, 0, 0, 43)
    shade.addColorStop(0, 'rgba(30, 14, 5, 0.76)')
    shade.addColorStop(0.45, 'rgba(30, 14, 5, 0.54)')
    shade.addColorStop(1, 'rgba(30, 14, 5, 0)')
    context.fillStyle = shade
    context.fillRect(-47, -47, 94, 94)
    return canvas
}

let artRequest: Promise<RealisticArt> | undefined

export function loadRealisticArt(): Promise<RealisticArt> {
    artRequest ??= Promise.all([
        loadImage(groundUrl),
        loadImage(glassUrl),
        loadImage(milkUrl),
        loadImage(catEyeUrl),
        loadImage(ironUrl),
    ])
        .then(([ground, glass, milk, catEye, iron]) => ({
            ground,
            shadow: createShadow(),
            marbles: {
                glass,
                milk,
                'cat-eye': catEye,
                iron,
                target: colorGlass(glass, '#d32716'),
                opponent: colorGlass(
                    glass,
                    marblePlayerColor('opponent', 'player'),
                ),
            },
        }))
        .catch((error: unknown) => {
            artRequest = undefined
            throw error
        })
    return artRequest
}
