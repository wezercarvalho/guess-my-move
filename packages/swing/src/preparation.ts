import type { FaceReading, HeadOrientation } from './headLook.js'
import { handSide, isOpenPalm, type HandPoint } from './pose.js'

export type ControlMode = 'face' | 'hands' | 'keyboard'
export type PreparationStep =
    | 'face'
    | 'left'
    | 'center'
    | 'right'
    | 'up'
    | 'down'
    | 'hands'
    | 'confirm'
    | 'ready'
export interface PreparationView {
    step: PreparationStep
    progress: number
    mode: ControlMode
    handCount: 1 | 2
    ready: boolean
    message: string
    issue: string | null
    palms: Readonly<{ left: boolean; right: boolean }>
}
const rad = Math.PI / 180
const directions = [
    'left',
    'center',
    'right',
    'center',
    'up',
    'center',
    'down',
    'center',
] as const
export function pointsVisible(
    points: readonly HandPoint[],
    minimum: number,
): boolean {
    return (
        points.length >= minimum &&
        points.every(
            (p) =>
                Number.isFinite(p.x) &&
                Number.isFinite(p.y) &&
                (p.z === undefined || Number.isFinite(p.z)) &&
                p.x >= 0 &&
                p.x <= 1 &&
                p.y >= 0 &&
                p.y <= 1,
        )
    )
}
export function faceUsable(face: FaceReading | null): boolean {
    if (
        !face?.orientation ||
        !Number.isFinite(face.orientation.yaw) ||
        !Number.isFinite(face.orientation.pitch) ||
        !pointsVisible(face.landmarks, 2)
    )
        return false
    const xs = face.landmarks.map((p) => p.x),
        ys = face.landmarks.map((p) => p.y)
    const x = (Math.min(...xs) + Math.max(...xs)) / 2
    const y = (Math.min(...ys) + Math.max(...ys)) / 2
    return x >= 0.25 && x <= 0.75 && y >= 0.25 && y <= 0.75
}
const messages: Record<PreparationStep, string> = {
    face: 'Centralize o rosto e mantenha a cabeça parada por 1 segundo.',
    left: '← Vire a cabeça para a sua esquerda.',
    right: 'Vire a cabeça para a sua direita. →',
    up: '↑ Incline a cabeça para cima.',
    down: '↓ Incline a cabeça para baixo.',
    center: 'Volte ao centro e mantenha a cabeça parada.',
    hands: 'Mostre a palma inteira à câmera, com os dedos estendidos.',
    confirm: 'Clique em Iniciar com teclado.',
    ready: 'Controles preparados.',
}
/** Pure machine. Calls use camera timestamps, never render-frame counts. */
export class SwingPreparation {
    private mode: ControlMode = 'face'
    private handCount: 1 | 2 = 1
    private step: PreparationStep = 'face'
    private progress = 0
    private lastAt = -Infinity
    private since: number | null = null
    private count = 0
    private neutral: HeadOrientation | null = null
    private oriented = false
    private directionIndex = 0
    private signs = { yaw: 1, pitch: 1 }
    private candidateSign = 0
    private firstYaw = 0
    private firstPitch = 0
    private reason: string | null = null
    private palms = { left: false, right: false }
    get view(): PreparationView {
        return {
            step: this.step,
            progress: this.progress,
            mode: this.mode,
            handCount: this.handCount,
            ready: this.step === 'ready',
            issue: this.reason,
            palms: this.palms,
            message:
                this.reason ??
                (this.step === 'hands' && this.handCount === 2
                    ? 'Mostre as duas palmas inteiras, com os dedos estendidos.'
                    : messages[this.step]),
        }
    }
    configure(mode: ControlMode, handCount: 1 | 2): void {
        this.mode = mode
        this.handCount = handCount
        this.reset()
    }
    reset(): void {
        this.step =
            this.mode === 'keyboard'
                ? 'confirm'
                : this.mode === 'face'
                  ? 'face'
                  : 'hands'
        this.neutral = null
        this.oriented = false
        this.directionIndex = 0
        this.signs = { yaw: 1, pitch: 1 }
        this.palms = { left: false, right: false }
        this.reason = null
        this.lastAt = -Infinity
        this.clearWindow()
    }
    restart(): void {
        this.clearWindow()
        this.palms = { left: false, right: false }
        this.reason = null
        this.lastAt = -Infinity
        this.step =
            this.mode === 'face' && !this.oriented
                ? 'face'
                : this.mode === 'keyboard'
                  ? 'confirm'
                  : 'hands'
    }
    confirmKeyboard(): void {
        if (this.mode === 'keyboard' && this.step === 'confirm')
            this.step = 'ready'
    }
    correct(orientation: HeadOrientation): HeadOrientation {
        return {
            yaw: orientation.yaw * this.signs.yaw,
            pitch: orientation.pitch * this.signs.pitch,
        }
    }
    expire(at: number): void {
        if (
            this.mode === 'keyboard' ||
            this.step === 'ready' ||
            at - this.lastAt <= 250
        )
            return
        this.clearWindow()
        this.palms = { left: false, right: false }
        this.reason =
            'Imagem sem atualização. Reposicione-se ou reinicie a câmera.'
    }
    private clearWindow(): void {
        this.since = null
        this.count = 0
        this.progress = 0
    }
    private hold(
        valid: boolean,
        at: number,
        duration: number,
        minimum = 2,
    ): boolean {
        if (!valid) {
            this.clearWindow()
            return false
        }
        this.since ??= at
        this.count++
        this.progress = Math.min(
            1,
            (at - this.since) / duration,
            this.count / minimum,
        )
        return this.progress >= 1
    }
    private next(step: PreparationStep): void {
        this.step = step
        this.candidateSign = 0
        this.clearWindow()
        this.reason = null
    }
    sample(input: {
        at: number
        face: FaceReading | null
        hands: readonly (readonly HandPoint[])[]
    }): void {
        const { at, face, hands } = input
        if (
            !Number.isFinite(at) ||
            at <= this.lastAt ||
            this.mode === 'keyboard' ||
            this.step === 'ready'
        )
            return
        if (at - this.lastAt > 250) this.clearWindow()
        this.lastAt = at
        this.reason = null
        if (this.mode === 'face' && !faceUsable(face)) {
            this.clearWindow()
            this.palms = { left: false, right: false }
            this.reason = face?.landmarks.length
                ? 'Enquadre o rosto inteiro e olhe para a câmera.'
                : 'Rosto não encontrado. Posicione-se no guia.'
            return
        }
        const pose = face?.orientation
        if (this.step === 'face' && pose) {
            if (
                !this.neutral ||
                Math.abs(pose.yaw - this.neutral.yaw) > 2 * rad ||
                Math.abs(pose.pitch - this.neutral.pitch) > 2 * rad
            ) {
                this.neutral = { ...pose }
                this.clearWindow()
            }
            if (this.hold(true, at, 1000, 12)) {
                this.directionIndex = 0
                this.next('left')
            }
            return
        }
        if (
            directions.includes(this.step as (typeof directions)[number]) &&
            pose &&
            this.neutral
        ) {
            const yaw = pose.yaw - this.neutral.yaw,
                pitch = pose.pitch - this.neutral.pitch
            if (this.step === 'center') {
                if (
                    this.hold(
                        Math.abs(yaw) <= 5 * rad && Math.abs(pitch) <= 5 * rad,
                        at,
                        400,
                    )
                )
                    this.advanceDirection()
                return
            }
            const horizontal = this.step === 'left' || this.step === 'right'
            const v = horizontal ? yaw : pitch,
                cross = horizontal ? pitch : yaw
            const opposite =
                this.step === 'right'
                    ? this.firstYaw
                    : this.step === 'down'
                      ? this.firstPitch
                      : 0
            if (Math.sign(v) !== this.candidateSign) {
                this.clearWindow()
                this.candidateSign = Math.sign(v)
            }
            const valid =
                Math.abs(v) >= 8 * rad &&
                Math.abs(cross) < 12 * rad &&
                (opposite === 0 || Math.sign(v) !== opposite)
            if (
                !valid &&
                opposite !== 0 &&
                Math.sign(v) === opposite &&
                Math.abs(v) >= 8 * rad
            )
                this.reason =
                    'Sentido inconsistente. Volte ao centro e tente o sentido indicado.'
            if (this.hold(valid, at, 400)) {
                if (this.step === 'left') {
                    this.firstYaw = Math.sign(v)
                    this.signs.yaw = -Math.sign(v)
                }
                if (this.step === 'up') {
                    this.firstPitch = Math.sign(v)
                    this.signs.pitch = Math.sign(v)
                }
                this.advanceDirection()
            }
            return
        }
        if (this.step === 'hands') {
            const visible = hands.filter((hand) => pointsVisible(hand, 21))
            const [left, right] = visible.sort(
                (a, b) => (b[9]?.x ?? 0.5) - (a[9]?.x ?? 0.5),
            )
            const palms = { left: false, right: false }
            if (left && right) {
                palms.left = isOpenPalm(left)
                palms.right = isOpenPalm(right)
            } else if (left) {
                palms[handSide(left)] = isOpenPalm(left)
            }
            this.palms = palms
            const recognized = Number(palms.left) + Number(palms.right)
            if (this.hold(recognized >= this.handCount, at, 500))
                this.next('ready')
        }
    }
    private advanceDirection(): void {
        this.directionIndex++
        if (this.directionIndex === directions.length) this.oriented = true
        this.next(directions[this.directionIndex] ?? 'hands')
    }
}
