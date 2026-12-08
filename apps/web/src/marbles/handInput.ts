import {
    createPinchDetector,
    createAimController,
    createTwoHandShot,
    DEFAULT_PHYSICS,
    shotVelocity,
    type HandSide,
    type LabeledHand,
    type ReleaseTrigger,
    type Vec,
    type PinchReading,
} from '@guess-my-move/marbles'
import type {
    MediaPipeHandedness,
    TrackedHand,
} from '../tracker/handTracker.js'
import type {
    AimView,
    DebugHand,
    ShotControl,
    TwoHandAimView,
} from './marblesTypes.js'

/**
 * O MediaPipe rotula a lateralidade supondo imagem espelhada (câmera frontal),
 * mas recebe o quadro cru do `<video>` (o espelho é só CSS): por isso `Right`
 * é a mão esquerda do jogador. Se o teste com câmera real mostrar o contrário,
 * basta trocar esta constante.
 */
export const MEDIAPIPE_LABEL_IS_MIRRORED = true

/** Lado da mão do ponto de vista do jogador, ou `null` sem lateralidade. */
export function playerSide(
    label: MediaPipeHandedness | undefined,
): HandSide | null {
    if (!label) return null
    const left = MEDIAPIPE_LABEL_IS_MIRRORED ? 'Right' : 'Left'
    return label === left ? 'left' : 'right'
}

/** Mãos do quadro com o lado do jogador; as sem lateralidade ficam de fora. */
export function labelHands(hands: readonly TrackedHand[]): LabeledHand[] {
    const labeled: LabeledHand[] = []
    for (const hand of hands) {
        const side = playerSide(hand.handedness)
        if (side)
            labeled.push({
                side,
                landmarks: hand.landmarks,
                gesture: hand.gesture ?? null,
            })
    }
    return labeled
}

export class MarblesHandInput {
    private readonly pinch = createPinchDetector()
    private readonly aim = createAimController({
        width: DEFAULT_PHYSICS.width,
        height: DEFAULT_PHYSICS.height,
    })
    private twoHand = createTwoHandShot()
    private twoHandArmed = false
    private state: {
        reading: PinchReading | null
        aimView: AimView | null
        controls: TwoHandAimView | null
        hands: DebugHand[]
        lastTrigger: ReleaseTrigger | null
    } = {
        reading: null,
        aimView: null,
        controls: null,
        hands: [],
        lastTrigger: null,
    }
    get reading() {
        return this.state.reading
    }
    get aimView() {
        return this.state.aimView
    }
    /** Força e direção das duas mãos, lidas mesmo fora da vez. */
    get controls() {
        return this.state.controls
    }
    get debugHands(): readonly DebugHand[] {
        return this.state.hands
    }
    /** Gesto que soltou o último tiro das duas mãos nesta sessão. */
    get lastTrigger() {
        return this.state.lastTrigger
    }
    clearReadings(): void {
        this.state.reading = null
        this.state.controls = null
        this.state.hands = []
    }
    resetAim(): void {
        this.aim.reset()
        this.twoHand.resetTurn()
    }
    resetForTurn(): void {
        this.aim.reset()
        this.pinch.reset()
        this.twoHand.resetTurn()
        this.state.aimView = null
    }
    resetForSession(): void {
        this.resetForTurn()
        this.twoHand = createTwoHandShot()
        this.twoHandArmed = false
        this.state.controls = null
        this.state.hands = []
        this.state.lastTrigger = null
    }
    /**
     * Lê o quadro: a pinça usa a primeira mão; as duas mãos usam até duas.
     * Devolve o vetor de tiro quando o gesto dispara na vez do jogador.
     */
    update(
        hands: readonly TrackedHand[],
        aspect: number,
        now: number,
        shooter: Vec | null,
        awaiting: boolean,
        control: ShotControl,
    ): Vec | null {
        if (control === 'twoHand') {
            this.state.reading = null
            return this.feedTwoHand(hands, aspect, now, awaiting && !!shooter)
        }
        this.state.controls = null
        this.state.hands = []
        const reading = this.pinch.update(hands[0]?.landmarks ?? null, aspect)
        this.state.reading = reading
        if (awaiting && shooter) return this.feedPinch(shooter, reading, now)
        return null
    }
    private feedPinch(
        shooter: Vec,
        reading: PinchReading,
        now: number,
    ): Vec | null {
        const out = this.aim.observePinch(shooter, reading, now)
        this.state.aimView = out.aiming
            ? {
                  kind: 'pinch',
                  pinch: out.aiming.pinch,
                  shot: out.aiming.shot,
              }
            : null
        if (out.fired) {
            this.state.aimView = null
            return out.fired
        }
        return null
    }

    /** Ao começar a vez, a direção da vez anterior é esquecida (é preciso apontar de novo). */
    private feedTwoHand(
        hands: readonly TrackedHand[],
        aspect: number,
        now: number,
        armed: boolean,
    ): Vec | null {
        if (armed && !this.twoHandArmed) this.twoHand.resetTurn()
        this.twoHandArmed = armed
        const reading = this.twoHand.update({
            hands: labelHands(hands),
            aspect,
            nowMs: now,
            armed,
        })
        const controls: TwoHandAimView = {
            kind: 'twoHand',
            power: reading.power,
            direction: reading.direction,
            leftVisible: reading.leftVisible,
            rightVisible: reading.rightVisible,
            releasing: reading.releasing,
            missing: reading.missing,
        }
        this.state.controls = controls
        this.state.aimView = armed ? controls : null
        this.state.hands = hands.map((hand) => ({
            side: playerSide(hand.handedness),
            label: hand.handedness ?? null,
            gesture: hand.gesture ?? null,
        }))
        if (!reading.fired) return null
        this.state.lastTrigger = reading.fired.trigger
        this.state.aimView = null
        return shotVelocity(reading.fired.direction, reading.fired.power)
    }
}
