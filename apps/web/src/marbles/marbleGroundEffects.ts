import {
    DEFAULT_PHYSICS,
    MAX_SHOT_SPEED,
    type Body,
    type Vec,
} from '@guess-my-move/marbles'

interface Trail {
    kind: 'trail'
    from: Vec
    to: Vec
}

interface Burst {
    kind: 'burst'
    position: Vec
    direction: Vec
}

interface EffectTiming {
    born: number
    duration: number
    intensity: number
}

type GroundEffect = (Trail | Burst) & EffectTiming

/** Sulco deixado pela bolita na terra; não esmaece até o chão ser limpo. */
interface Mark {
    from: Vec
    to: Vec
    intensity: number
}

const MAX_EFFECTS = 42
/** Teto de sulcos por chão; acima dele, os mais antigos saem primeiro. */
const MAX_MARKS = 1500
export const MARK_COLOR = '#4a2a0c'
export const TRAIL_COLOR = '#59320e'
const STRONG_LAUNCH_SPEED = 650
const STRONG_IMPACT_SPEED = 420
const IMPACT_POSITION_MARGIN = 12
const BURST_PARTICLES = [
    { forward: 0.35, sideways: -0.64, size: 0.85 },
    { forward: 0.9, sideways: 0.48, size: 1.0 },
    { forward: 0.62, sideways: -0.25, size: 0.66 },
    { forward: 0.14, sideways: 0.75, size: 0.68 },
] as const

function intensityFor(speed: number): number {
    return Math.min(1, Math.max(0, speed / MAX_SHOT_SPEED))
}

interface Impact {
    position: Vec
    direction: Vec
    speed: number
}

/**
 * Reconhece uma troca forte de velocidade na normal entre duas bolitas próximas.
 * A distância ao longo do trecho aceita contatos ocorridos entre dois snapshots.
 */
function ballImpact(a: Body, b: Body, nextA: Body, nextB: Body): Impact | null {
    const x = b.pos.x - a.pos.x
    const y = b.pos.y - a.pos.y
    const dx = nextB.pos.x - nextA.pos.x - x
    const dy = nextB.pos.y - nextA.pos.y - y
    const lengthSquared = dx * dx + dy * dy
    const t = lengthSquared
        ? Math.max(0, Math.min(1, -(x * dx + y * dy) / lengthSquared))
        : 0
    const distance = Math.hypot(x + t * dx, y + t * dy)
    // Após a transferência de velocidade o receptor já pode estar afastando-se.
    const distanceToOldB = Math.hypot(
        b.pos.x - nextA.pos.x,
        b.pos.y - nextA.pos.y,
    )
    const distanceToNewB = Math.hypot(
        nextB.pos.x - a.pos.x,
        nextB.pos.y - a.pos.y,
    )
    const nearest = Math.min(distance, distanceToOldB, distanceToNewB)
    if (nearest > a.radius + b.radius + IMPACT_POSITION_MARGIN) return null
    const previousDistance = Math.hypot(x, y)
    if (!previousDistance) return null
    const direction = { x: x / previousDistance, y: y / previousDistance }
    const speed =
        (a.vel.x - b.vel.x) * direction.x + (a.vel.y - b.vel.y) * direction.y
    const nextSpeed =
        (nextA.vel.x - nextB.vel.x) * direction.x +
        (nextA.vel.y - nextB.vel.y) * direction.y
    if (speed < STRONG_IMPACT_SPEED || nextSpeed > 0) return null

    const at = nearest === distance ? t : nearest === distanceToOldB ? 1 : 0
    const position = {
        x: a.pos.x + (nextA.pos.x - a.pos.x) * at + direction.x * a.radius,
        y: a.pos.y + (nextA.pos.y - a.pos.y) * at + direction.y * a.radius,
    }
    return { position, direction, speed }
}

function wallImpact(previous: Body, current: Body): Impact | null {
    for (const axis of ['x', 'y'] as const) {
        const speed = Math.abs(previous.vel[axis])
        if (
            speed < STRONG_IMPACT_SPEED ||
            previous.vel[axis] * current.vel[axis] >= 0
        )
            continue
        const extent =
            axis === 'x' ? DEFAULT_PHYSICS.width : DEFAULT_PHYSICS.height
        const directionSign = Math.sign(current.vel[axis])
        const limit =
            directionSign > 0 ? current.radius : extent - current.radius
        if (
            Math.min(
                Math.abs(previous.pos[axis] - limit),
                Math.abs(current.pos[axis] - limit),
            ) > IMPACT_POSITION_MARGIN
        )
            continue
        return {
            position: { ...current.pos, [axis]: limit },
            direction:
                axis === 'x'
                    ? { x: directionSign, y: 0 }
                    : { x: 0, y: directionSign },
            speed,
        }
    }
    return null
}

export class MarbleGroundEffects {
    private effects: GroundEffect[] = []
    private marks: Mark[] = []

    clear(): void {
        this.effects = []
        this.marks = []
    }

    trail(from: Vec, body: Body, now: number): void {
        const intensity = intensityFor(Math.hypot(body.vel.x, body.vel.y))
        if (this.marks.length === MAX_MARKS) this.marks.shift()
        this.marks.push({ from, to: body.pos, intensity })
        this.add({
            kind: 'trail',
            from,
            to: body.pos,
            born: now,
            duration: 160 + 350 * intensity,
            intensity,
        })
    }

    launch(previous: Body, shooter: Body, now: number): void {
        const speed = Math.hypot(shooter.vel.x, shooter.vel.y)
        const displacement = Math.hypot(
            shooter.pos.x - previous.pos.x,
            shooter.pos.y - previous.pos.y,
        )
        if (speed < STRONG_LAUNCH_SPEED || displacement > shooter.radius * 6)
            return
        const direction = {
            x: -shooter.vel.x / speed,
            y: -shooter.vel.y / speed,
        }
        this.burst({ position: previous.pos, direction, speed }, now)
    }

    impacts(
        previous: readonly Body[],
        current: readonly Body[],
        now: number,
    ): void {
        const continuous = current.map(
            (body, index) =>
                Math.hypot(
                    body.pos.x - previous[index].pos.x,
                    body.pos.y - previous[index].pos.y,
                ) <=
                body.radius * 6,
        )
        for (let i = 0; i < current.length; i++) {
            if (!continuous[i] || current[i] === previous[i]) continue
            const wall = wallImpact(previous[i], current[i])
            if (wall) this.burst(wall, now)
            for (let j = i + 1; j < current.length; j++) {
                if (!continuous[j]) continue
                const impact = ballImpact(
                    previous[i],
                    previous[j],
                    current[i],
                    current[j],
                )
                if (impact) this.burst(impact, now)
            }
        }
    }

    hasVisibleEffects(now: number): boolean {
        this.effects = this.effects.filter(
            ({ born, duration }) => now - born < duration,
        )
        return this.effects.length > 0
    }

    /** Desenha os sulcos permanentes e, por cima, os efeitos que ainda estão visíveis. */
    paint(context: CanvasRenderingContext2D, now: number): void {
        this.paintMarks(context)
        if (!this.hasVisibleEffects(now)) return
        context.save()
        context.lineCap = 'round'
        for (const effect of this.effects) {
            const age = Math.max(0, (now - effect.born) / effect.duration)
            const fade = 1 - age
            if (effect.kind === 'trail') {
                const { from, to, intensity } = effect
                context.globalAlpha = fade * (0.13 + 0.48 * intensity)
                context.strokeStyle = TRAIL_COLOR
                context.lineWidth = 1 + 4 * intensity
                context.beginPath()
                context.moveTo(from.x, from.y + 1)
                context.lineTo(to.x, to.y + 1)
                context.stroke()

                context.fillStyle = '#e1ab65'
                context.globalAlpha = fade * (0.12 + 0.38 * intensity)
                context.beginPath()
                context.arc(
                    from.x - age * 3,
                    from.y + 2,
                    0.8 + intensity * (2 + age * 3),
                    0,
                    Math.PI * 2,
                )
                context.fill()
            } else {
                this.paintBurst(context, effect, age)
            }
        }
        context.restore()
    }

    /** Sulcos discretos e sem esmaecer; a ponta reta evita contas escuras nas emendas. */
    private paintMarks(context: CanvasRenderingContext2D): void {
        if (this.marks.length === 0) return
        context.save()
        context.lineCap = 'butt'
        context.strokeStyle = MARK_COLOR
        for (const { from, to, intensity } of this.marks) {
            context.globalAlpha = 0.1 + 0.2 * intensity
            context.lineWidth = 1.5 + 3 * intensity
            context.beginPath()
            context.moveTo(from.x, from.y + 1)
            context.lineTo(to.x, to.y + 1)
            context.stroke()
        }
        context.restore()
    }

    private paintBurst(
        context: CanvasRenderingContext2D,
        burst: Burst & EffectTiming,
        age: number,
    ): void {
        const { position, direction, intensity } = burst
        const spread = (6 + 20 * intensity) * (0.2 + age)
        context.fillStyle = '#f0bf7b'
        context.globalAlpha = (1 - age) ** 2 * (0.3 + 0.36 * intensity)
        for (const { forward, sideways, size } of BURST_PARTICLES) {
            const x =
                position.x +
                spread * (direction.x * forward - direction.y * sideways)
            const y =
                position.y +
                spread * (direction.y * forward + direction.x * sideways)
            context.beginPath()
            context.arc(
                x,
                y,
                size * (1.8 + intensity * 3.4 + age * 3),
                0,
                Math.PI * 2,
            )
            context.fill()
        }
    }

    private burst({ position, direction, speed }: Impact, now: number): void {
        const intensity = intensityFor(speed)
        this.add({
            kind: 'burst',
            position,
            direction,
            intensity,
            born: now,
            duration: 270 + intensity * 230,
        })
    }

    private add(effect: GroundEffect): void {
        if (this.effects.length === MAX_EFFECTS) this.effects.shift()
        this.effects.push(effect)
    }
}
