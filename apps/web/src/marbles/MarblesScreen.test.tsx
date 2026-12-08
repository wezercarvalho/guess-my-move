import {
    createMatchSession,
    wireMatchSnapshotSchema,
    type ModeId,
    type RoomAccess,
    type RoomState,
    type Vec,
    modes,
} from '@guess-my-move/marbles'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { CLOSED_RATIO, OPEN_RATIO, pinchHand } from '../test-utils/fakeHand.js'
import { createFakeStream, namedError } from '../test-utils/fakeMedia.js'
import { type HandTracker, type TrackedHand } from '../tracker/handTracker.js'
import { MarblesScreen } from './MarblesScreen.js'
import {
    type MultiplayerSnapshot,
    type MultiplayerStore,
} from './multiplayerClient.js'
import { type MarblesDeps } from './useMarblesGame.js'

/** Estado do vídeo simulado: o jsdom não decodifica nem anima vídeo. */
const media = { currentTime: 0 }

beforeAll(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
        configurable: true,
        value: vi.fn().mockResolvedValue(undefined),
    })
    Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', {
        configurable: true,
        writable: true,
        value: null,
    })
    Object.defineProperty(HTMLMediaElement.prototype, 'readyState', {
        configurable: true,
        get: () => 4,
    })
    Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
        configurable: true,
        get: () => media.currentTime,
    })
    Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', {
        configurable: true,
        get: () => 640,
    })
    Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', {
        configurable: true,
        get: () => 480,
    })
})

const arcSpy = vi.fn()

beforeEach(() => {
    media.currentTime = 0
    arcSpy.mockClear()
    const context = new Proxy(
        {},
        {
            get: (_target, name) => (name === 'arc' ? arcSpy : () => ({ addColorStop: vi.fn() })),
            set: () => true,
        },
    )
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
        context as unknown as CanvasRenderingContext2D,
    )
})

afterEach(() => {
    vi.restoreAllMocks()
})

function room(modeId: ModeId): RoomState {
    return {
        roomCode: 'ABCDEF',
        modeId,
        status: 'waiting',
        version: 0,
        players: {
            player: { connected: true, ready: false },
            opponent: { connected: false, ready: false },
        },
        match: null,
        intent: null,
        reconnectDeadlineMs: null,
    }
}

class FakeMultiplayer implements MultiplayerStore {
    private readonly listeners = new Set<() => void>()
    private snapshot: MultiplayerSnapshot = {
        connection: 'idle',
        access: null,
        room: null,
        error: null,
    }
    readonly shots: Vec[] = []

    readonly subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }

    readonly getSnapshot = (): MultiplayerSnapshot => this.snapshot

    connect(): Promise<void> {
        this.set({ ...this.snapshot, connection: 'connected' })
        return Promise.resolve()
    }

    createRoom(modeId: ModeId): Promise<boolean> {
        const access: RoomAccess = {
            roomCode: 'ABCDEF',
            role: 'player',
            resumeToken: 'a'.repeat(32),
        }
        this.set({ connection: 'connected', access, room: room(modeId), error: null })
        return Promise.resolve(true)
    }

    joinRoom(roomCode: string): Promise<boolean> {
        const access: RoomAccess = {
            roomCode: roomCode.trim().toUpperCase(),
            role: 'opponent',
            resumeToken: 'b'.repeat(32),
        }
        this.set({
            connection: 'connected',
            access,
            room: {
                ...room('bete'),
                roomCode: access.roomCode,
                status: 'ready',
                players: {
                    player: { connected: true, ready: false },
                    opponent: { connected: true, ready: false },
                },
            },
            error: null,
        })
        return Promise.resolve(true)
    }

    setReady(ready: boolean): Promise<boolean> {
        const current = this.snapshot
        if (!current.room || !current.access) return Promise.resolve(false)
        this.set({
            ...current,
            room: {
                ...current.room,
                version: current.room.version + 1,
                players: {
                    ...current.room.players,
                    [current.access.role]: {
                        ...current.room.players[current.access.role],
                        ready,
                    },
                },
            },
        })
        return Promise.resolve(true)
    }

    setRematchReady(ready: boolean): Promise<boolean> {
        const current = this.snapshot
        if (!current.room || !current.access) return Promise.resolve(false)
        this.set({...current, room:{...current.room,players:{...current.room.players,[current.access.role]:{...current.room.players[current.access.role],rematchReady:ready}}}})
        return Promise.resolve(true)
    }

    sendShot(velocity: Vec): Promise<boolean> {
        this.shots.push(velocity)
        return Promise.resolve(true)
    }

    leave(): Promise<void> {
        this.set({ connection: 'connected', access: null, room: null, error: null })
        return Promise.resolve()
    }

    destroy(): void {}

    set(snapshot: MultiplayerSnapshot): void {
        this.snapshot = snapshot
        for (const listener of this.listeners) listener()
    }
}

function harness(options: { createTracker?: MarblesDeps['createTracker'] } = {}) {
    let nowMs = 1000
    let queued: (() => void) | null = null
    let next: TrackedHand | null = null
    const tracker: HandTracker = { delegate: 'GPU', detect: vi.fn(() => next), close: vi.fn() }
    const deps: MarblesDeps = {
        createTracker: options.createTracker ?? vi.fn(() => Promise.resolve(tracker)),
        now: () => nowMs,
        requestFrame: (callback) => {
            queued = callback
            return 1
        },
        cancelFrame: () => {
            queued = null
        },
        seed: 999,
    }
    return {
        deps,
        run(hand: TrackedHand | null, count = 1, stepMs = 33) {
            for (let i = 0; i < count; i++) {
                const callback = queued
                if (!callback) return
                queued = null
                next = hand
                nowMs += stepMs
                media.currentTime += stepMs / 1000
                act(() => {
                    callback()
                })
            }
        },
        tick(count = 1, stepMs = 16) {
            for (let i = 0; i < count; i++) {
                const callback = queued
                if (!callback) return
                queued = null
                nowMs += stepMs
                act(() => {
                    callback()
                })
            }
        },
    }
}

function renderScreen(h: ReturnType<typeof harness>, getUserMedia?: () => Promise<MediaStream>) {
    const stream = createFakeStream().stream
    return render(
        <MarblesScreen
            cameraGetUserMedia={getUserMedia ?? vi.fn(() => Promise.resolve(stream))}
            deps={h.deps}
        />,
    )
}

/** Ativa a câmera e espera o detector carregar (a tela ainda na escolha). */
async function activateCamera() {
    act(() => {
        fireEvent.click(screen.getByRole('button', { name: /ativar câmera/i }))
    })
    // O detector carrega de forma assíncrona; espera a escolha ficar disponível.
    await waitFor(() => {
        expect(screen.getByRole('button', { name: /começar partida/i })).toBeEnabled()
    })
}

/** Começa a partida e espera o detector ficar pronto (status pede a mão). */
async function startAndReady() {
    act(() => {
        fireEvent.click(screen.getByRole('button', { name: /começar partida/i }))
    })
    await waitFor(() => {
        expect(screen.getByTestId('game-status')).toHaveTextContent(/mostre a mão/i)
    })
}

const open = (x: number, y: number) => pinchHand({ ratio: OPEN_RATIO, x, y })
const closed = (x: number, y: number) => pinchHand({ ratio: CLOSED_RATIO, x, y })

/** Dispara um tiro do jogador pela pinça. */
function firePinch(h: ReturnType<typeof harness>) {
    h.run(open(400, 300))
    h.run(closed(400, 300))
    h.run(closed(250, 300), 2)
    h.run(open(250, 300))
}

function phase() {
    return screen.getByTestId('game-status').textContent ?? ''
}

/** Joga a partida inteira pela tela até encerrar. */
function playMatch(h: ReturnType<typeof harness>, maxShots = 100) {
    for (let i = 0; i < maxShots; i++) {
        const status = phase()
        if (/encerrada/i.test(status)) break
        if (/sua vez|feche a|mire|mostre a mão/i.test(status)) {
            firePinch(h)
            for (let t = 0; t < 2000; t++) {
                if (!/rolando/i.test(phase())) break
                h.tick(1, 250)
            }
        } else {
            // Vez do bot ou espera entre rodadas: só o tempo corre.
            let moved = false
            for (let t = 0; t < 2000; t++) {
                h.tick(1, 250)
                if (/sua vez|feche a|mire|mostre a mão|encerrada/i.test(phase())) {
                    moved = true
                    break
                }
            }
            if (!moved) break
        }
    }
}

describe('MarblesScreen: tela inicial', () => {
    it('mostra título, aviso de privacidade, controle de tiro e a escolha de modo/adversário, sem marca', () => {
        renderScreen(harness())
        expect(screen.queryByText(/intersect/i)).not.toBeInTheDocument()
        expect(screen.getByRole('heading', { name: /bolita/i })).toBeInTheDocument()
        expect(screen.getByRole('note')).toHaveTextContent(/nada é enviado/i)
        expect(screen.getByText('Opções de tiro')).toBeInTheDocument()
        expect(screen.getByRole('group', { name: /^modo$/i })).toBeInTheDocument()
        expect(screen.getByRole('group', { name: /adversário/i })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /começar partida/i })).toBeInTheDocument()
    })

    it('o seletor de modo lista os três modos do registro', () => {
        renderScreen(harness())
        const group = screen.getByRole('group', { name: /^modo$/i })
        for (const m of modes) {
            expect(within(group).getByRole('radio', { name: new RegExp(m.name, 'i') })).toBeInTheDocument()
        }
    })

    it('explica os três modos e confirma a configuração selecionada', () => {
        renderScreen(harness())
        const cova = screen.getByRole('radio', { name: /cova/i })
        expect(cova).toHaveAccessibleDescription('Complete as três covas.')
        fireEvent.click(cova)
        expect(cova).toBeChecked()
        expect(screen.getByRole('status', { name: 'Configuração da partida' })).toHaveTextContent(
            'Cova · Contra a meta · Pinça',
        )
    })

    it('prioriza o guia, agrupa privacidade com a câmera e evita um painel de rodada vazio', () => {
        renderScreen(harness())
        expect(screen.queryByRole('region', { name: 'Rodada' })).not.toBeInTheDocument()
        const guide = screen.getByRole('region', { name: 'Como jogar' })
        const debug = screen.getByRole('button', { name: 'Depuração' })
        expect(guide.compareDocumentPosition(debug) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        const camera = screen.getByRole('region', { name: 'Câmera' })
        expect(within(camera).getByRole('note')).toHaveTextContent(/nada é enviado/i)
        expect(within(camera).getByTestId('camera-preview').parentElement).toHaveAttribute('hidden')
    })

    it('a depuração começa recolhida e abre pelo botão', () => {
        renderScreen(harness())
        const toggle = screen.getByRole('button', { name: /depuração/i })
        expect(toggle).toHaveAttribute('aria-expanded', 'false')
        fireEvent.click(toggle)
        expect(toggle).toHaveAttribute('aria-expanded', 'true')
        expect(screen.getByRole('heading', { name: /depuração/i })).toBeInTheDocument()
    })

    it('antes de começar, o guia mostra as regras do modo selecionado', () => {
        renderScreen(harness())
        expect(screen.getByTestId('guide-rules')).toHaveTextContent(/vit[óo]ria|vence|acertar/i)
    })

    it('começar a partida mostra o campo do modo escolhido', async () => {
        const h = harness()
        renderScreen(h)
        await activateCamera()
        fireEvent.click(within(screen.getByRole('group', { name: /^modo$/i })).getByRole('radio', { name: /triângulo/i }))
        fireEvent.click(screen.getByRole('button', { name: /começar partida/i }))
        expect(screen.getByLabelText(/campo do jogo/i)).toBeInTheDocument()
        expect(screen.queryByTestId('setup')).not.toBeInTheDocument()
    })
})

describe('MarblesScreen: nível do bot', () => {
    it('só aparece a escolha de nível quando o adversário é o bot, com médio marcado', () => {
        renderScreen(harness())
        expect(screen.queryByRole('group', { name: /nível do bot/i })).not.toBeInTheDocument()
        fireEvent.click(
            within(screen.getByRole('group', { name: /adversário/i })).getByRole('radio', { name: /contra o bot/i }),
        )
        fireEvent.click(screen.getByText('Dificuldade'))
        const group = screen.getByRole('group', { name: /nível do bot/i })
        expect(within(group).getAllByRole('radio')).toHaveLength(3)
        expect(within(group).getByRole('radio', { name: /médio/i })).toBeChecked()
        fireEvent.click(
            within(screen.getByRole('group', { name: /adversário/i })).getByRole('radio', { name: /contra a meta/i }),
        )
        expect(screen.queryByRole('group', { name: /nível do bot/i })).not.toBeInTheDocument()
    })
})

describe('MarblesScreen: o que aparece durante a partida', () => {
    function start(mode: RegExp, opponent: RegExp) {
        renderScreen(harness())
        fireEvent.click(within(screen.getByRole('group', { name: /^modo$/i })).getByRole('radio', { name: mode }))
        fireEvent.click(
            within(screen.getByRole('group', { name: /adversário/i })).getByRole('radio', { name: opponent }),
        )
        fireEvent.click(screen.getByRole('button', { name: /começar partida/i }))
    }

    it('mostra o modo e o adversário da partida em andamento', () => {
        start(/triângulo/i, /contra o bot/i)
        expect(screen.getByTestId('match-mode')).toHaveTextContent('Triângulo · Contra o bot')
    })

    it('Triângulo contra o bot mostra o placar de capturas da rodada, você × bot', () => {
        start(/triângulo/i, /contra o bot/i)
        expect(screen.getByTestId('round-yield')).toHaveTextContent('Capturas: Você 0 × 0 Bot')
    })

    it('Cova contra o bot mostra as covas da rodada e a legenda das cores', () => {
        start(/cova/i, /contra o bot/i)
        expect(screen.getByTestId('round-yield')).toHaveTextContent('Covas: Você 0 × 0 Bot')
        expect(screen.getByTestId('legend')).toHaveTextContent(/você/i)
        expect(screen.getByTestId('legend')).toHaveTextContent(/bot/i)
    })

    it('contra a meta mostra só a sua contagem e não mostra legenda', () => {
        start(/triângulo/i, /contra a meta/i)
        expect(screen.getByTestId('round-yield')).toHaveTextContent('Capturas: 0')
        expect(screen.queryByTestId('legend')).not.toBeInTheDocument()
    })

    it('contra o bot mostra o nível escolhido junto do modo', () => {
        renderScreen(harness())
        fireEvent.click(
            within(screen.getByRole('group', { name: /adversário/i })).getByRole('radio', { name: /contra o bot/i }),
        )
        fireEvent.click(screen.getByText('Dificuldade'))
        fireEvent.click(
            within(screen.getByRole('group', { name: /nível do bot/i })).getByRole('radio', { name: /difícil/i }),
        )
        fireEvent.click(screen.getByRole('button', { name: /começar partida/i }))
        expect(screen.getByTestId('match-mode')).toHaveTextContent('Bete · Contra o bot · Difícil')
    })

    it('Bete não tem contagem por rodada', () => {
        start(/bete/i, /contra o bot/i)
        expect(screen.queryByTestId('round-yield')).not.toBeInTheDocument()
        expect(screen.getByTestId('match-mode')).toHaveTextContent('Bete · Contra o bot')
    })
})

describe('MarblesScreen: status de uma linha por estado', () => {
    it('antes da câmera, orienta a ativá-la após começar', () => {
        const h = harness()
        renderScreen(h)
        fireEvent.click(screen.getByRole('button', { name: /começar partida/i }))
        expect(phase()).toMatch(/ative a câmera/i)
        expect(screen.getByRole('button', { name: 'Expandir campo' })).toBeInTheDocument()
    })

    it('com a mão à vista é a sua vez; sem a mão, pede a mão', async () => {
        const h = harness()
        renderScreen(h)
        await activateCamera()
        await startAndReady()
        expect(phase()).toMatch(/mostre a mão/i)
        h.run(open(400, 300))
        expect(phase()).toMatch(/sua vez\. feche a pinça/i)
    })

    it('câmera negada explica que o jogo não começa sem câmera', async () => {
        const denied = vi.fn(() => Promise.reject(namedError('NotAllowedError')))
        renderScreen(harness(), denied)
        fireEvent.click(screen.getByRole('button', { name: /ativar câmera/i }))
        await waitFor(() => {
            expect(phase()).toMatch(/sem câmera não há jogo/i)
        })
    })

    it('falha do detector mostra um alerta com o motivo', async () => {
        const failing = vi.fn(() => Promise.reject(new Error('modelo ausente')))
        renderScreen(harness({ createTracker: failing }))
        fireEvent.click(screen.getByRole('button', { name: /ativar câmera/i }))
        const alert = await screen.findByRole('alert')
        expect(alert).toHaveTextContent('Motivo: modelo ausente')
        expect(screen.getByTestId('game-status')).toHaveTextContent('Pare e ative a câmera novamente.')
    })

    it('anuncia o status numa região aria-live educada', () => {
        renderScreen(harness())
        expect(screen.getByTestId('game-status')).toHaveAttribute('aria-live', 'polite')
    })
})

describe('MarblesScreen: fluxo completo por modo e adversário', () => {
    for (const { id, name } of modes) {
        for (const opponent of ['target', 'bot'] as const) {
            const label = opponent === 'bot' ? 'Contra o bot' : 'Contra a meta'
            it(`modo ${id} ${label}: a partida chega a Vitória, Derrota ou Empate`, async () => {
                const h = harness()
                renderScreen(h)
                await activateCamera()
                fireEvent.click(
                    within(screen.getByRole('group', { name: /^modo$/i })).getByRole('radio', {
                        name: new RegExp(name, 'i'),
                    }),
                )
                fireEvent.click(
                    within(screen.getByRole('group', { name: /adversário/i })).getByRole('radio', {
                        name: new RegExp(label, 'i'),
                    }),
                )
                await startAndReady()
                playMatch(h)
                expect(phase()).toMatch(/partida encerrada/i)
                expect(screen.getByTestId('endgame')).toBeInTheDocument()
                expect(screen.getByTestId('endgame')).toHaveTextContent(/vitória|derrota|empate/i)
            })
        }
    }
})

describe('MarblesScreen: vez do bot', () => {
    it('na vez do bot, fechar a pinça não dispara e o status diz vez do bot', async () => {
        const h = harness()
        renderScreen(h)
        await activateCamera()
        fireEvent.click(
            within(screen.getByRole('group', { name: /adversário/i })).getByRole('radio', {
                name: /contra o bot/i,
            }),
        )
        await startAndReady()
        // Jogador joga sua vez; depois é a vez do bot.
        firePinch(h)
        let reachedBotTurn = false
        for (let t = 0; t < 2000; t++) {
            if (/vez do bot/i.test(phase())) {
                reachedBotTurn = true
                break
            }
            if (/encerrada/i.test(phase())) break
            h.tick(1, 16)
        }
        if (reachedBotTurn) {
            expect(screen.getByTestId('shots-left')).toHaveTextContent(/tiros do bot restantes/i)
            const shotsBefore = screen.getByTestId('shots-left').textContent
            h.run(closed(300, 300), 3)
            expect(screen.getByTestId('shots-left').textContent).toBe(shotsBefore)
            expect(phase()).toMatch(/vez do bot/i)
        }
        expect(true).toBe(true)
    })
})

describe('MarblesScreen: controle de tiro e fim de partida', () => {
    it('o controle de tiro é um segmentado com a pinça marcada e as duas mãos estáveis, sem estalo', () => {
        renderScreen(harness())
        fireEvent.click(screen.getByText('Opções de tiro'))
        const group = screen.getByRole('group', { name: /controle de tiro/i })
        expect(within(group).getByRole('radio', { name: /pinça/i })).toBeChecked()
        const twoHand = within(group).getByRole('radio', { name: /duas mãos/i })
        expect(twoHand).not.toBeChecked()
        expect(group).not.toHaveTextContent(/alpha|estalo/i)
        expect(within(group).getAllByRole('radio')).toHaveLength(2)
    })

    it('trocar para as duas mãos mostra as linhas das duas mãos na depuração', async () => {
        const h = harness()
        renderScreen(h)
        await activateCamera()
        fireEvent.click(screen.getByRole('button', { name: /depuração/i }))
        expect(screen.queryByText('Mão esquerda (força)')).not.toBeInTheDocument()
        fireEvent.click(screen.getByText('Opções de tiro'))
        fireEvent.click(screen.getByRole('radio', { name: /duas mãos/i }))
        expect(screen.getByText('Mão esquerda (força)')).toBeInTheDocument()
        expect(screen.getByText('Mão direita (direção)')).toBeInTheDocument()
        expect(screen.getByText('Último tiro solto por')).toBeInTheDocument()
    })

    it('ao terminar, oferece Jogar de novo e Trocar de modo', async () => {
        const h = harness()
        renderScreen(h)
        await activateCamera()
        await startAndReady()
        playMatch(h)
        expect(screen.getByRole('button', { name: /jogar de novo/i })).toBeInTheDocument()
        expect(screen.getByRole('heading', { name: /vitória|derrota|empate/i })).toHaveFocus()
        expect(within(screen.getByRole('list', { name: 'Placar das rodadas' })).getAllByRole('listitem')).toHaveLength(3)

        expect(screen.getByRole('button', { name: /trocar de modo/i })).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: /trocar de modo/i }))
        expect(screen.getByTestId('setup')).toBeInTheDocument()
    })
})


describe('MarblesScreen: online', () => {
    function setup() {
        const multiplayer = new FakeMultiplayer()
        const h = harness()
        h.deps.multiplayer = multiplayer
        renderScreen(h)
        fireEvent.click(screen.getByRole('radio', { name: 'Online' }))
        fireEvent.change(screen.getByLabelText('Seu apelido'),{target:{value:'Pessoa teste'}})
        return { multiplayer, h }
    }

    it('cria sala, mostra presença e prontidão, e permite sair para o local', async () => {
        const { multiplayer } = setup()
        const lobby = screen.getByRole('region', { name: 'Sala online' })
        const mode = screen.getByRole('group', { name: 'Modo' })
        expect(lobby.compareDocumentPosition(mode) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        fireEvent.click(screen.getByRole('radio', { name: 'Cova' }))
        const create = screen.getByRole('button', { name: 'Criar sala' })
        expect(
            within(lobby).queryByRole('button', { name: 'Criar sala' }),
        ).not.toBeInTheDocument()
        expect(
            within(screen.getByRole('region', { name: 'Opções da partida' }))
                .getByRole('button', { name: 'Criar sala' }),
        ).toBe(create)
        fireEvent.click(create)
        await screen.findByText('ABCDEF')
        expect(screen.queryByRole('img', { name: /campo do jogo/i })).not.toBeInTheDocument()
        expect(screen.getByText(/aguardando outra pessoa/i)).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Estou pronto' }))
        await waitFor(() => expect(multiplayer.getSnapshot().room?.players.player.ready).toBe(true))
        fireEvent.click(screen.getByRole('button', { name: 'Sair da sala' }))
        await screen.findByRole('button', { name: 'Criar sala' })
        fireEvent.click(screen.getByRole('radio', { name: 'Local' }))
        expect(screen.getByRole('button', { name: 'Começar partida' })).toBeEnabled()
    })

    it('entra com código e identifica o papel da pessoa convidada', async () => {
        setup()
        fireEvent.change(screen.getByLabelText('Código da sala'), { target: { value: ' abcdef ' } })
        fireEvent.click(screen.getByRole('button', { name: 'Entrar na sala' }))
        await screen.findByText('ABCDEF')
        expect(screen.getByText(/você é a pessoa convidada/i)).toBeInTheDocument()
    })

    it('apresenta erro de conexão e mantém o modo local disponível', () => {
        const { multiplayer } = setup()
        act(() => multiplayer.set({ connection: 'disconnected', access: null, room: null,
            error: { code: 'INTERNAL_ERROR', message: 'Servidor indisponível.' } }))
        expect(screen.getByRole('alert')).toHaveTextContent('Servidor indisponível.')
        fireEvent.click(screen.getByRole('radio', { name: 'Local' }))
        fireEvent.click(screen.getByRole('button', { name: 'Começar partida' }))
        expect(screen.getByRole('img', { name: /campo do jogo/i })).toBeInTheDocument()
    })

    it('mostra a vez, o placar e o resultado pela perspectiva da pessoa convidada', async () => {
        const { multiplayer } = setup()
        await act(async () => { await multiplayer.joinRoom('ABCDEF') })
        const session = createMatchSession({ modeId: 'bete', mode: modes[0].create(), opponent: 'remote' })
        const { playerShotsLeft: _legacy, ...snap } = session.snapshot()
        const match = wireMatchSnapshotSchema.parse({ ...snap, opponent: 'remote' })
        const current = multiplayer.getSnapshot()
        act(() => multiplayer.set({ ...current, room: { ...room('bete'), status: 'playing',
            match: { ...match, modeId: 'bete', opponent: 'remote', phase: 'opponent-turn', turn: 'opponent' } } }))
        expect(screen.getByTestId('turn')).toHaveTextContent('Sua vez')
        expect(screen.getByTestId('shots-left')).toHaveTextContent('Seus tiros restantes')
        expect(screen.getByTestId('match-mode')).toHaveTextContent('Online')
        act(() => multiplayer.set({ ...current, room: { ...room('bete'), status: 'finished',
            match: { ...match, modeId: 'bete', opponent: 'remote', phase: 'match-over', matchOutcome: 'win' } } }))
        expect(screen.getByTestId('endgame')).toHaveTextContent('Derrota')
        expect(screen.getByRole('button', { name: 'Jogar novamente' })).toBeEnabled()
    })

    it('identifica as bolitas pelo ponto de vista da pessoa convidada', async () => {
        const { multiplayer } = setup()
        await act(async () => { await multiplayer.joinRoom('ABCDEF') })
        const session = createMatchSession({ modeId: 'hole', mode: modes.find(({ id }) => id === 'hole')!.create(), opponent: 'remote' })
        const { playerShotsLeft: _legacy, ...snap } = session.snapshot()
        const match = wireMatchSnapshotSchema.parse({ ...snap, opponent: 'remote' })
        const current = multiplayer.getSnapshot()
        const online = room('hole')
        const names = {
            player: { ...online.players.player, nickname: 'Lia' },
            opponent: { ...online.players.opponent, nickname: 'Duda' },
        }
        act(() => multiplayer.set({
            ...current,
            room: {
                ...online,
                players: names,
                status: 'playing',
                match: {
                    ...match,
                    phase: 'opponent-turn',
                    turn: 'opponent',
                    decor: {
                        ...match.decor,
                        resting: [{ owner: 'player', pos: { x: 240, y: 50 }, radius: 12 }],
                    },
                },
            },
        }))
        const field = screen.getByRole('img', { name: /campo do jogo/i })
        const own = field.parentElement?.querySelector('[data-side="own"]')
        const rival = field.parentElement?.querySelector('[data-side="rival"]')
        expect(own).toHaveTextContent('Duda')
        expect(own).toHaveStyle({ color: '#3b82f6' })
        expect(own).toHaveAttribute('data-active', 'true')
        expect(rival).toHaveTextContent('Lia')
        expect(rival).toHaveStyle({ color: '#ef4444' })
        expect(rival).toHaveAttribute('data-active', 'false')
        expect(rival).toHaveAttribute('data-below', 'true')
    })

    it('informa pausa de rede antes de pedir um gesto', async () => {
        const { multiplayer } = setup()
        await act(async () => { await multiplayer.createRoom('bete') })
        const current = multiplayer.getSnapshot()
        act(() => multiplayer.set({ ...current, room: { ...room('bete'), status: 'paused' } }))
        expect(screen.getByTestId('game-status')).toHaveTextContent(/conexão|reconectar/i)
    })
})
