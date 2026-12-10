import {
    createAimController,
    createPinchDetector,
    DEFAULT_PINCH,
    pinchRatio,
    type Vec,
} from '@guess-my-move/marbles'
import {
    headOrientationFromMatrix,
    isOpenPalm,
    isWebPose,
    SwingPreparation,
} from '@guess-my-move/swing'
import { describe, expect, it } from 'vitest'

import { type Scene, bolitaPinch, teiaCalibration, teiaWeb } from './choreography.js'
import { faceResult } from './faceModel.js'
import { CURLS, handLandmarks } from './handModel.js'

/** Proporções de câmera comuns: a pose precisa valer nas duas. */
const ASPECTS = [4 / 3, 16 / 9]
const FRAME_MS = 1000 / 30

/** Mãos que o detector simulado entrega no instante `t` (só as opacas, como no runtime). */
function detected(scene: Scene, t: number, aspect: number) {
    return scene
        .hands(t)
        .filter((hand) => hand.opacity >= 0.99)
        .map((hand) => ({ label: hand.label, landmarks: handLandmarks(hand.pose, aspect) }))
}

function* frames(scene: Scene) {
    for (let t = 0; t <= scene.duration; t += FRAME_MS) yield t
}

describe('handModel', () => {
    it.each(ASPECTS)('gera uma mão aberta, uma pose de teia e uma pinça reconhecíveis (aspecto %d)', (aspect) => {
        const base = { x: 0.5, y: 0.7, size: 0.15, rotation: 0, pinch: 0 }
        const open = handLandmarks({ ...base, curl: CURLS.open }, aspect)
        const web = handLandmarks({ ...base, curl: CURLS.web, left: true }, aspect)
        const pinch = handLandmarks({ ...base, curl: CURLS.open, pinch: 1 }, aspect)
        expect(open).toHaveLength(21)
        expect(isOpenPalm(open)).toBe(true)
        expect(isWebPose(open)).toBe(false)
        expect(isWebPose(web)).toBe(true)
        expect(pinchRatio(open, aspect)).toBeGreaterThan(DEFAULT_PINCH.openRatio)
        expect(pinchRatio(pinch, aspect)).toBeLessThan(DEFAULT_PINCH.closeRatio)
    })

    it('espelha o x como o quadro cru da câmera', () => {
        const pose = { x: 0.2, y: 0.5, size: 0.1, rotation: 0, pinch: 0, curl: CURLS.open }
        const [wrist] = handLandmarks(pose, 4 / 3)
        expect(wrist?.x).toBeCloseTo(0.8)
        expect(wrist?.y).toBeCloseTo(0.5)
    })
})

describe('bolitaPinch', () => {
    it.each(ASPECTS)('dispara pela pinça real um tiro na direção do alvo da Bete (aspecto %d)', (aspect) => {
        // Bete: bolinha de tiro em (150, 300) e o primeiro alvo em (550, 300).
        const shooter: Vec = { x: 150, y: 300 }
        const pinch = createPinchDetector()
        const aim = createAimController()
        const shots: Vec[] = []
        for (const t of frames(bolitaPinch)) {
            const [hand] = detected(bolitaPinch, t, aspect)
            const out = aim.observePinch(shooter, pinch.update(hand?.landmarks ?? null, aspect), t)
            if (out.fired) shots.push(out.fired)
        }
        expect(shots).toHaveLength(1)
        const [shot] = shots
        expect(shot?.x).toBeGreaterThan(0)
        expect(Math.abs((shot?.y ?? 0) / (shot?.x ?? 1))).toBeLessThan(0.02)
    })
})

describe('teiaWeb', () => {
    it.each(ASPECTS)('mantém as duas mãos e alterna a teia da esquerda para a direita (aspecto %d)', (aspect) => {
        const poses = (t: number) =>
            Object.fromEntries(detected(teiaWeb, t, aspect).map((hand) => [hand.label, hand.landmarks]))
        // `Right` é a mão esquerda da pessoa (o MediaPipe rotula como imagem espelhada).
        const left = (t: number) => poses(t)['Right'] ?? []
        const right = (t: number) => poses(t)['Left'] ?? []
        expect(detected(teiaWeb, 600, aspect)).toHaveLength(2)
        expect(isWebPose(left(1800))).toBe(true)
        expect(isOpenPalm(right(1800))).toBe(true)
        expect(isOpenPalm(left(3400))).toBe(true)
        expect(isWebPose(right(3400))).toBe(true)
        expect(isOpenPalm(left(4700))).toBe(true)
        expect(isOpenPalm(right(4700))).toBe(true)
    })
})

describe('teiaCalibration', () => {
    it('conclui a calibragem real de rosto e duas mãos', () => {
        const preparation = new SwingPreparation()
        preparation.configure('face', 2)
        for (const t of frames(teiaCalibration)) {
            const result = faceResult(teiaCalibration.face?.(t) ?? { yaw: 0, pitch: 0 })
            const matrix = result.facialTransformationMatrixes[0]?.data ?? []
            preparation.sample({
                at: t,
                face: {
                    orientation: headOrientationFromMatrix(matrix),
                    landmarks: result.faceLandmarks[0] ?? [],
                },
                hands: detected(teiaCalibration, t, 4 / 3).map((hand) => hand.landmarks),
            })
        }
        expect(preparation.view.ready).toBe(true)
    })
})
