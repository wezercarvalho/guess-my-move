/**
 * Runtime dos tutoriais, carregado só pelo gerador (`scripts/capture-tutorials.mjs`) no
 * servidor de desenvolvimento: substitui o `@mediapipe/tasks-vision` por detectores que leem
 * o roteiro corrente e desenha a mesma mão por cima da página. Nenhuma página do app importa
 * este módulo; nenhum quadro da câmera é lido.
 */
import { type SceneName, type SceneHand, SCENES } from './choreography.js'
import { faceResult } from './faceModel.js'
import { handLandmarks, type Point } from './handModel.js'

interface Playing {
    scene: SceneName
    start: number
    /** Elemento sobre o qual a mão é desenhada (o campo, a cena, a prévia). */
    target: Element
}

let playing: Playing | null = null
/** Proporção do vídeo visto pelo detector; a mão desenhada usa a mesma. */
let videoAspect = 4 / 3

const now = () => performance.now()

function sceneHands(): { hands: SceneHand[]; t: number } {
    if (!playing) return { hands: [], t: 0 }
    const t = now() - playing.start
    return { hands: SCENES[playing.scene].hands(t), t }
}

/** Gesto pronto do reconhecedor, deduzido da pose como o MediaPipe faria. */
function gestureOf(hand: SceneHand): string {
    const { curl } = hand.pose
    if (curl.middle > 0.5 && curl.index < 0.5 && curl.pinky < 0.5) return 'ILoveYou'
    if (curl.index > 0.5 && curl.middle > 0.5) return 'Closed_Fist'
    if (curl.index < 0.5 && curl.middle < 0.5 && hand.pose.pinch < 0.5) return 'Open_Palm'
    return 'None'
}

function detect(video: HTMLVideoElement) {
    if (video.videoWidth > 0 && video.videoHeight > 0)
        videoAspect = video.videoWidth / video.videoHeight
    // Mão entrando ou saindo (translúcida) ainda não conta para o detector.
    const hands = sceneHands().hands.filter((hand) => hand.opacity >= 0.99)
    return {
        landmarks: hands.map((hand) => handLandmarks(hand.pose, videoAspect)),
        handedness: hands.map((hand) => [{ categoryName: hand.label, score: 0.98 }]),
        gestures: hands.map((hand) => [{ categoryName: gestureOf(hand), score: 0.9 }]),
    }
}

const detector = {
    detectForVideo: detect,
    recognizeForVideo: detect,
    close() {},
}

/** Rosto do roteiro corrente; sem roteiro, parado de frente. */
const face = {
    detectForVideo: () =>
        faceResult(
            (playing && SCENES[playing.scene].face?.(now() - playing.start)) ?? { yaw: 0, pitch: 0 },
        ),
    close() {},
}

/** Substitutos das classes do `@mediapipe/tasks-vision` usadas pelo app. */
export const FilesetResolver = { forVisionTasks: () => Promise.resolve({}) }
export const HandLandmarker = { createFromOptions: () => Promise.resolve(detector) }
export const GestureRecognizer = { createFromOptions: () => Promise.resolve(detector) }
export const FaceLandmarker = { createFromOptions: () => Promise.resolve(face) }

const SVG = 'http://www.w3.org/2000/svg'
const FINGERS = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
    [17, 18, 19, 20],
] as const
const PALM = [0, 1, 5, 9, 13, 17] as const
const WIDTH = [0.2, 0.17, 0.18, 0.17, 0.14] as const

let layer: SVGSVGElement | null = null

/** A camada fica no mesmo nível do alvo: um `<dialog>` modal ou a tela cheia ficam acima do `body`. */
function ensureLayer(target: Element | null): SVGSVGElement {
    const host =
        (document.fullscreenElement?.contains(target) ? document.fullscreenElement : null) ??
        target?.closest('dialog[open]') ??
        document.body
    const svg = layer ?? document.createElementNS(SVG, 'svg')
    if (!layer) {
        svg.setAttribute('aria-hidden', 'true')
        svg.style.cssText =
            'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483647;overflow:visible'
        layer = svg
    }
    if (svg.parentElement !== host) host.append(svg)
    return svg
}

/** Caixa com a proporção do vídeo, centrada no alvo: onde a imagem espelhada é desenhada. */
function frameBox(target: Element) {
    const rect = target.getBoundingClientRect()
    let width = rect.width
    let height = width / videoAspect
    if (height > rect.height) {
        height = rect.height
        width = height * videoAspect
    }
    return {
        x: rect.x + (rect.width - width) / 2,
        y: rect.y + (rect.height - height) / 2,
        width,
        height,
    }
}

function handMarkup(points: Point[], palm: number, opacity: number): string {
    const path = (indices: readonly number[]) =>
        indices
            .map((i, n) => `${n ? 'L' : 'M'}${points[i]?.x.toFixed(1)} ${points[i]?.y.toFixed(1)}`)
            .join(' ')
    const fingers = FINGERS.map((finger, i) => ({ d: path(finger), w: palm * (WIDTH[i] ?? 0.16) }))
    const outline = fingers
        .map((f) => `<path d="${f.d}" stroke="#1d130b" stroke-width="${(f.w + palm * 0.07).toFixed(1)}"/>`)
        .join('')
    const fill = fingers
        .map((f) => `<path d="${f.d}" stroke="#f1c29b" stroke-width="${f.w.toFixed(1)}"/>`)
        .join('')
    const palmPath = `${path(PALM)} Z`
    return (
        `<g opacity="${opacity.toFixed(2)}" fill="none" stroke-linecap="round" stroke-linejoin="round" filter="url(#gmm-shadow)">` +
        `<path d="${palmPath}" fill="#1d130b" stroke="#1d130b" stroke-width="${(palm * 0.3).toFixed(1)}"/>` +
        outline +
        `<path d="${palmPath}" fill="#f1c29b" stroke="#f1c29b" stroke-width="${(palm * 0.23).toFixed(1)}"/>` +
        fill +
        `</g>`
    )
}

function captionMarkup(text: string, box: ReturnType<typeof frameBox>): string {
    const size = Math.max(15, Math.min(24, box.width / 28))
    const width = text.length * size * 0.56 + size * 2
    const x = box.x + box.width / 2
    const y = box.y + size * 2
    return (
        `<g font-family="Inter, system-ui, sans-serif" font-weight="700" font-size="${size.toFixed(1)}">` +
        `<rect x="${(x - width / 2).toFixed(1)}" y="${(y - size * 1.15).toFixed(1)}" width="${width.toFixed(1)}" height="${(size * 1.9).toFixed(1)}" rx="${(size * 0.95).toFixed(1)}" fill="rgba(10,10,10,.82)" stroke="#e0a91b" stroke-width="1.5"/>` +
        `<text x="${x.toFixed(1)}" y="${(y + size * 0.18).toFixed(1)}" fill="#f6ead2" text-anchor="middle">${text}</text>` +
        `</g>`
    )
}

let drawing = false

function draw() {
    const svg = ensureLayer(playing?.target ?? null)
    if (!playing) {
        svg.innerHTML = ''
        drawing = false
        return
    }
    drawing = true
    const { hands, t } = sceneHands()
    const box = frameBox(playing.target)
    const toScreen = (point: Point): Point => ({
        x: box.x + (1 - point.x) * box.width,
        y: box.y + point.y * box.height,
    })
    const drawn = hands
        .filter((hand) => hand.opacity > 0.01)
        .map((hand) =>
            handMarkup(
                handLandmarks(hand.pose, videoAspect).map(toScreen),
                hand.pose.size * box.height,
                hand.opacity,
            ),
        )
        .join('')
    const caption = SCENES[playing.scene].caption(t)
    svg.innerHTML =
        '<defs><filter id="gmm-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-opacity=".45"/></filter></defs>' +
        drawn +
        (caption ? captionMarkup(caption, box) : '')
    requestAnimationFrame(draw)
}

/**
 * Começa um roteiro: a mão passa a valer para o detector e é desenhada sobre `selector`.
 * Resolve quando o roteiro termina.
 */
export function play(scene: SceneName, selector: string): Promise<void> {
    const target = document.querySelector(selector)
    if (!target) return Promise.reject(new Error(`Alvo do tutorial não encontrado: ${selector}`))
    playing = { scene, start: now(), target }
    if (!drawing) requestAnimationFrame(draw)
    const duration = SCENES[scene].duration
    return new Promise((resolve) =>
        setTimeout(() => {
            playing = null
            draw()
            resolve()
        }, duration),
    )
}
