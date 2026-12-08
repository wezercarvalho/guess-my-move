import {
    type Body,
    type Competitor,
    type FieldDecor,
    DEFAULT_PHYSICS,
    type Vec,
} from '@guess-my-move/marbles'

import { type MarbleRolling } from './marbleRolling.js'
import { marblePlayerColor } from './playerColors.js'
import {
    type MarbleGraphic,
    type MarbleStyle,
    type RealisticArt,
} from './realisticArt.js'

export interface RealisticField {
    art: RealisticArt
    style: MarbleStyle
    rolling?: MarbleRolling
    now?: number
}

type Context = CanvasRenderingContext2D

function marble(
    context: Context,
    x: number,
    y: number,
    radius: number,
    color: string,
): void {
    const shade = context.createRadialGradient(
        x - radius / 3,
        y - radius / 3,
        1,
        x,
        y,
        radius,
    )
    shade.addColorStop(0, '#ffffff')
    shade.addColorStop(0.35, color)
    shade.addColorStop(1, '#00000066')
    context.beginPath()
    context.arc(x, y, radius, 0, Math.PI * 2)
    context.fillStyle = shade
    context.fill()
}

function ring(
    context: Context,
    x: number,
    y: number,
    radius: number,
    dash: number[],
): void {
    context.beginPath()
    context.arc(x, y, radius, 0, Math.PI * 2)
    context.setLineDash(dash)
    context.stroke()
    context.setLineDash([])
}

/** Seta tracejada da bolinha de tiro na direção da velocidade, com ponta aberta. */
function arrow(
    context: Context,
    from: Vec,
    velocity: Vec,
    power: number,
): void {
    const speed = Math.hypot(velocity.x, velocity.y)
    if (speed === 0) return
    const ux = velocity.x / speed
    const uy = velocity.y / speed
    const length = 60 + 140 * power
    const tipX = from.x + ux * length
    const tipY = from.y + uy * length
    context.beginPath()
    context.moveTo(from.x + ux * 24, from.y + uy * 24)
    context.lineTo(tipX, tipY)
    context.moveTo(tipX - ux * 14 - uy * 8, tipY - uy * 14 + ux * 8)
    context.lineTo(tipX, tipY)
    context.lineTo(tipX - ux * 14 + uy * 8, tipY - uy * 14 - ux * 8)
    context.setLineDash([8, 6])
    context.stroke()
    context.setLineDash([])
}

/** Cursor da mão no campo: posição da pinça e se está fechada. */
export interface HandCursor {
    point: Vec
    closed: boolean
}

/** Mira em andamento a desenhar: elástico da pinça ou seta das duas mãos. */
export type AimDraw =
    | {
          kind: 'pinch'
          pinch: Vec
          shot: { velocity: Vec; power: number } | null
      }
    | {
          /** Direção da mão direita, força da esquerda e se o joinha começou. */
          kind: 'twoHand'
          direction: Vec | null
          power: number
          releasing?: boolean
      }

/** O que a tela entrega ao desenho do campo de um modo qualquer. */
export interface FieldDraw {
    field: readonly Body[]
    decor: FieldDecor | null
    aim: AimDraw | null
    /** Tiro anunciado do adversário antes de ser aplicado. */
    opponentIntent?: { velocity: Vec; power: number } | null
    hand: HandCursor | null
    /** Dono da bolinha de tiro (índice 0): define a cor. Ausente = o jogador. */
    shooterOwner?: Competitor
    /** Perspectiva local das cores e da aparência da bolita. */
    ownRole?: Competitor
}

/** Desenha o círculo do triângulo ou as covas (com a ativa destacada). */
function drawDecor(
    context: Context,
    decor: FieldDecor,
    realistic: boolean,
): void {
    if (decor.circle) {
        if (realistic) {
            context.lineWidth = 4
            context.strokeStyle = 'rgba(246, 203, 143, 0.75)'
            ring(
                context,
                decor.circle.x,
                decor.circle.y,
                decor.circle.radius,
                [6, 6],
            )
        }
        context.lineWidth = 2
        context.strokeStyle = realistic ? '#372214' : 'rgba(60, 40, 20, 0.55)'
        ring(
            context,
            decor.circle.x,
            decor.circle.y,
            decor.circle.radius,
            [6, 6],
        )
    }
    if (decor.holes) {
        const { positions, radius, active } = decor.holes
        positions.forEach((pos, index) => {
            context.beginPath()
            context.arc(pos.x, pos.y, radius, 0, Math.PI * 2)
            context.fillStyle = '#3a2a16'
            context.fill()
            context.lineWidth = index === active ? 4 : 2
            context.strokeStyle =
                index === active
                    ? '#f2c14e'
                    : realistic
                      ? '#b88a55'
                      : 'rgba(60, 40, 20, 0.6)'
            context.stroke()
        })
    }
}

/**
 * Desenha o campo 2D visto de cima para QUALQUER modo: terreno, a geometria do
 * modo (círculo do triângulo, covas com a ativa destacada), os corpos (a bolinha
 * de tiro em azul e as demais em vermelho), o cursor da mão e, durante a mira, o
 * elástico/seta de previsão. As coordenadas são as do campo; o CSS escala o
 * canvas. O desenho não conhece regras de modo: consome só corpos e geometria.
 */
export function drawField(
    canvas: HTMLCanvasElement,
    draw: FieldDraw,
    realistic?: RealisticField,
): void {
    const canvasContext = canvas.getContext('2d')
    if (!canvasContext) {
        if (realistic) throw new Error('Canvas 2D indisponível')
        return
    }
    const context = canvasContext
    const { width, height } = DEFAULT_PHYSICS
    const {
        field,
        decor,
        aim,
        opponentIntent,
        hand,
        shooterOwner = 'player',
        ownRole = 'player',
    } = draw

    context.clearRect(0, 0, width, height)
    if (!realistic) {
        const sandX = width * 0.38
        const sandY = height * 0.35
        const sand = context.createRadialGradient(
            sandX,
            sandY,
            0,
            sandX,
            sandY,
            width * 0.75,
        )
        sand.addColorStop(0, '#b68253')
        sand.addColorStop(1, '#875937')
        context.fillStyle = sand
        context.fillRect(0, 0, width, height)
    }
    context.lineWidth = 6
    context.strokeStyle = realistic ? '#382518' : '#7a5a34'
    context.strokeRect(3, 3, width - 6, height - 6)

    realistic?.rolling?.paintContacts(context, realistic.now ?? 0)
    if (decor) drawDecor(context, decor, Boolean(realistic))

    function drawMarble(
        body: Pick<Body, 'pos' | 'radius'>,
        owner?: Competitor,
        index?: number,
    ) {
        const {
            pos: { x, y },
            radius,
        } = body
        if (realistic) {
            const graphic: MarbleGraphic =
                owner === undefined
                    ? 'target'
                    : owner === ownRole
                      ? realistic.style
                      : 'opponent'
            const sprite = realistic.art.marbles[graphic]
            context.drawImage(
                index !== undefined && realistic.rolling
                    ? realistic.rolling.frame(index, sprite)
                    : sprite,
                x - radius,
                y - radius,
                2 * radius,
                2 * radius,
            )
        } else {
            marble(
                context,
                x,
                y,
                radius,
                owner ? marblePlayerColor(owner, ownRole) : '#e5533d',
            )
        }
    }

    if (realistic) {
        const shadow = realistic.art.shadow
        const drawShadow = ({
            pos: { x, y },
            radius,
        }: Pick<Body, 'pos' | 'radius'>) => {
            context.drawImage(
                shadow,
                x - radius * 1.25,
                y - radius * 1.2,
                radius * 4,
                radius * 4,
            )
        }
        field.forEach(drawShadow)
        decor?.resting?.forEach(drawShadow)
    }
    field.forEach((body, index) =>
        drawMarble(body, index === 0 ? shooterOwner : undefined, index),
    )

    decor?.resting?.forEach((rest) => drawMarble(rest, rest.owner))

    const shooter = field.length > 0 ? field[0].pos : { x: 0, y: 0 }

    if (opponentIntent) {
        context.lineCap = 'round'
        context.lineWidth = 4
        context.strokeStyle = '#f2c14e'
        arrow(context, shooter, opponentIntent.velocity, opponentIntent.power)
    }

    // Duas mãos: direção do indicador da direita, comprimento pela força da esquerda.
    if (field.length > 0 && aim?.kind === 'twoHand' && aim.direction) {
        context.lineCap = 'round'
        context.lineWidth = aim.releasing ? 4 : 3
        context.strokeStyle = aim.releasing
            ? '#f2c14e'
            : realistic
              ? '#9bdcff'
              : '#1e3a8a'
        arrow(context, shooter, aim.direction, aim.power)
    }

    if (hand && !aim) {
        context.lineWidth = 3
        if (hand.closed) {
            context.beginPath()
            context.arc(hand.point.x, hand.point.y, 9, 0, Math.PI * 2)
            context.fillStyle = '#2f855a'
            context.fill()
        } else {
            context.strokeStyle = '#ffffff'
            context.beginPath()
            context.arc(hand.point.x, hand.point.y, 11, 0, Math.PI * 2)
            context.stroke()
        }
    }

    if (aim?.kind === 'pinch') {
        context.lineCap = 'round'
        context.lineWidth = 3
        context.strokeStyle = realistic ? '#91efc0' : '#2f855a'
        context.beginPath()
        context.moveTo(aim.pinch.x, aim.pinch.y)
        context.lineTo(shooter.x, shooter.y)
        context.stroke()

        context.beginPath()
        context.arc(aim.pinch.x, aim.pinch.y, 9, 0, Math.PI * 2)
        context.fillStyle = '#2f855a'
        context.fill()

        if (aim.shot) {
            context.lineWidth = 3
            context.strokeStyle = realistic ? '#9bdcff' : '#1e3a8a'
            arrow(context, shooter, aim.shot.velocity, aim.shot.power)
        }
    }
}
