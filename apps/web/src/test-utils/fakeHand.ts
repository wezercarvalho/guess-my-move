import { DEFAULT_TWO_HAND, type HandSide, type Vec } from '@guess-my-move/marbles'

import { type TrackedHand } from '../tracker/handTracker.js'

/** Proporção da imagem simulada (640 x 480). */
export const FAKE_ASPECT = 640 / 480

/** Campo do bete, em unidades (igual ao padrão do pacote marbles). */
const FIELD = { width: 800, height: 600 }

/**
 * Mão simulada com 21 landmarks: a escala (pulso até a base do dedo médio) vale
 * 0,2 e a pinça tem a razão pedida. O ponto da pinça cai em (`x`, `y`) do campo,
 * já considerando o espelhamento horizontal que o detector aplica.
 */
export function pinchHand(options: { ratio: number; x: number; y: number }): TrackedHand {
    const { ratio, x, y } = options
    const points = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }))
    const centerX = 1 - x / FIELD.width
    const centerY = y / FIELD.height
    // O pulso e a base do dedo médio acompanham a pinça, para a mão inteira se mover no campo.
    points[0] = { x: centerX, y: centerY + 0.3 }
    points[9] = { x: centerX, y: centerY + 0.1 }
    const gap = (ratio * 0.2) / FAKE_ASPECT
    points[4] = { x: centerX - gap / 2, y: centerY }
    points[8] = { x: centerX + gap / 2, y: centerY }
    return { landmarks: points }
}

export const OPEN_RATIO = 0.8
export const CLOSED_RATIO = 0.2

/** Altura da palma (0 = topo) que dá a força pedida, de 0 a 1. */
export function heightForPower(power: number): number {
    const { bottom, top } = DEFAULT_TWO_HAND
    return bottom - power * (bottom - top)
}

/**
 * Mão simulada do jogador, como o MediaPipe a entrega: imagem crua (não espelhada)
 * e rótulo de lateralidade trocado, já que o MediaPipe rotula supondo imagem
 * espelhada (a mão esquerda do jogador vem como `Right`). A palma fica na altura
 * `y`; o indicador aponta para `point` como o jogador vê a tela (espelhada).
 */
export function playerHand(
    side: HandSide,
    options: { y?: number; point?: Vec; gesture?: string; score?: number } = {},
): TrackedHand {
    const { y = 0.5, point = { x: 0, y: -1 }, gesture, score = 0.9 } = options
    const x = side === 'left' ? 0.7 : 0.3
    const landmarks = Array.from({ length: 21 }, () => ({ x, y }))
    landmarks[0] = { x, y: y + 0.08 }
    landmarks[9] = { x, y: y - 0.08 }
    landmarks[8] = { x: x - point.x * 0.15, y: y + point.y * 0.15 }
    return {
        landmarks,
        handedness: side === 'left' ? 'Right' : 'Left',
        gesture: gesture ? { name: gesture, score } : null,
    }
}

/**
 * As duas mãos mirando: força pela esquerda, direção pela direita e, na mão
 * direita, um joinha (`thumb`) ou outro gesto pronto (`gesture`, como o punho).
 */
export function aimingHands(
    options: { power?: number; point?: Vec; thumb?: boolean; gesture?: string } = {},
): TrackedHand[] {
    const { power = 0.6, point = { x: 1, y: 0 }, thumb = false } = options
    const gesture = thumb ? 'Thumb_Up' : options.gesture
    return [
        playerHand('left', { y: heightForPower(power) }),
        playerHand('right', { point, ...(gesture ? { gesture } : {}) }),
    ]
}
