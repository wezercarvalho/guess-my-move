import type {
    Body,
    BotLevel,
    BotPlanner,
    Competitor,
    FieldDecor,
    HandSide,
    MatchPhase,
    ModeId,
    Opponent,
    Outcome,
    ReleaseTrigger,
    ShotMissing,
    Vec,
} from '@guess-my-move/marbles'
import type {
    HandTracker,
    MediaPipeHandedness,
    TrackerDelegate,
} from '../tracker/handTracker.js'
import type { MultiplayerSnapshot } from './multiplayerClient.js'

export type MarblesTrackerStatus = 'idle' | 'loading' | 'ready' | 'error'

/** Modo de tiro: a pinça com arrasto (padrão) ou as duas mãos (força e direção separadas). */
export type ShotControl = 'pinch' | 'twoHand'

export type PlayType = 'local' | 'online'

/** Dependências do controlador; em testes, o relógio e os quadros são controlados. */
export interface MarblesEnv {
    /** Cria o detector para uma mão (pinça) ou duas (duas mãos). */
    createTracker: (maxHands: 1 | 2) => Promise<HandTracker>
    requestFrame: (callback: () => void) => number
    cancelFrame: (handle: number) => void
    /** Relógio monotônico em ms. */
    now: () => number
    /** Planejador do bot (injetável para teste); por padrão, `DEFAULT_BOT`. */
    createBot?: (level: BotLevel) => BotPlanner
    /** Semente base da partida contra o bot (injetável para teste). */
    seed?: number
}

/** Acesso aos elementos da tela, entregue na montagem (nunca durante a renderização). */
export interface MarblesSurfaces {
    getVideo: () => HTMLVideoElement | null
    getOverlay: () => HTMLCanvasElement | null
}

/** Uma mão lida no quadro, para a depuração. */
export interface DebugHand {
    /** Lado do jogador; `null` quando o MediaPipe não informou a lateralidade. */
    side: HandSide | null
    /** Rótulo bruto do MediaPipe. */
    label: MediaPipeHandedness | null
    gesture: { name: string; score: number } | null
}

/** Números do painel de depuração. */
export interface MarblesDebug {
    delegate: TrackerDelegate | null
    ratio: number | null
    pinchClosed: boolean
    handVisible: boolean
    frames: number
    cameraFps: number | null
    medianMs: number | null
    p95Ms: number | null
    twoHand: {
        hands: readonly DebugHand[]
        /** Gesto que soltou o último tiro: joinha simples ou estalo. */
        lastTrigger: ReleaseTrigger | null
    }
}

/** Mira da pinça em andamento: o campo desenha o elástico e a seta. */
export interface PinchAimView {
    kind: 'pinch'
    pinch: Vec
    shot: { velocity: Vec; power: number } | null
}

/** Controle das duas mãos: força da esquerda, direção da direita e o joinha. */
export interface TwoHandAimView {
    kind: 'twoHand'
    /** Força de 0 a 1. */
    power: number
    /** Direção unitária no campo; `null` enquanto não apontou nesta vez. */
    direction: Vec | null
    leftVisible: boolean
    rightVisible: boolean
    /** Joinha em andamento. */
    releasing: boolean
    /** O que faltou no último joinha. */
    missing: ShotMissing | null
}

/** Mira exposta à tela, conforme o controle de tiro. */
export type AimView = PinchAimView | TwoHandAimView

/** Próximo tiro anunciado do adversário antes de ser aplicado. */
export interface OpponentIntent {
    velocity: Vec
    power: number
}

/** Estado da partida exposto à tela. */
export interface MatchView {
    modeId: string
    opponent: Opponent
    phase: MatchPhase
    round: number
    roundsPerMatch: number
    roundOutcomes: Outcome[]
    lastRoundOutcome: Outcome | null
    matchOutcome: Outcome | null
    turn: Competitor | null
    shotsLeft: Record<Competitor, number>
    roundYield: Record<Competitor, number>
    scoreLabel: string | null
    field: Body[]
    decor: FieldDecor | null
}

/** Foto imutável do jogo, entregue à interface a cada mudança. */
export interface MarblesSnapshot {
    playType: PlayType
    multiplayer: MultiplayerSnapshot
    /** `true` antes de uma partida ou sala começar. */
    choosing: boolean
    modeId: ModeId
    opponent: Opponent
    /** Nível do bot escolhido (vale só contra o bot). */
    botLevel: BotLevel
    shotControl: ShotControl
    trackerStatus: MarblesTrackerStatus
    /** Câmera negada, indisponível ou falhou. */
    cameraFailed: boolean
    /** Motivo da falha do detector; `null` quando não há falha. */
    failureReason: string | null
    /** A partida em andamento; `null` enquanto na tela de escolha. */
    match: MatchView | null
    /** Duas mãos: força e direção sempre que a câmera lê (barra de força e guia). */
    controls: TwoHandAimView | null
    /** Mira em andamento (só na vez do jogador). */
    aim: AimView | null
    /** Próximo tiro do adversário enquanto a prévia curta está visível. */
    opponentIntent: OpponentIntent | null
    /** Posição da pinça no campo e se está fechada; `null` quando a mão não é vista. */
    hand: { point: Vec; closed: boolean } | null
    debug: MarblesDebug
}
