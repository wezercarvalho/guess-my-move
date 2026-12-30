/**
 * Rosto sintético dos tutoriais, no formato do `FaceLandmarker`: só a direção da cabeça e um
 * contorno centrado, o bastante para a calibragem da Teia Urbana. Função pura, sem DOM.
 */
import type { HeadPose } from './choreography.js'

/** Contorno do rosto centrado no quadro, só para o enquadramento da calibragem. */
const OUTLINE = Array.from({ length: 36 }, (_, i) => {
    const angle = (i / 36) * Math.PI * 2
    return { x: 0.5 + Math.cos(angle) * 0.1, y: 0.42 + Math.sin(angle) * 0.14, z: 0 }
})

/**
 * Resultado do detector de rosto para a cabeça em `head`: a coluna frontal da matriz de
 * transformação aponta para onde a cabeça olha (o inverso de `headOrientationFromMatrix`).
 */
export function faceResult(head: HeadPose) {
    const yaw = (head.yaw * Math.PI) / 180
    const pitch = (head.pitch * Math.PI) / 180
    const forward = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
    return {
        facialTransformationMatrixes: [{ data: [1, 0, 0, 0, 0, 1, 0, 0, ...forward, 0, 0, 0, -40, 1] }],
        faceLandmarks: [OUTLINE],
    }
}
