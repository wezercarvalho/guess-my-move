import { type SwingOnlineSnapshot } from './multiplayerClient.js'
import { createSwingState, type SwingRoomState, type SwingInput, type City, type SwingState } from '@guess-my-move/swing'
import { describe, expect, it, vi } from 'vitest'

import { type HandTracker, type TrackedHand } from '../tracker/handTracker.js'
import { type SwingRenderer } from './cityRenderer.js'
import { SwingController, type SwingEnv } from './swingController.js'

/** Um prédio alto 40 m à frente do ponto de partida (origem, olhando para -Z). */
const city: City = {
    version: 1,
    name: 'teste',
    attribution: 'Dados do mapa de teste',
    bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
    buildings: [{ height: 300, ring: [-10, -50, 10, -50, 10, -40, -10, -40] }],
    roads: [],
}

const hand = (x: number, gesture?: TrackedHand['gesture']): TrackedHand => ({
    landmarks: Array.from({ length: 21 }, () => ({ x, y: 0.5 })),
    ...(gesture ? { gesture } : {}),
})

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

function setup(overrides: Partial<SwingEnv> = {}) {
    let time = 0
    let pending: (() => void) | null = null
    const renderer = { resize: vi.fn(), render: vi.fn(), dispose: vi.fn() }
    const keys = new EventTarget()
    const tracker = {
        delegate: 'CPU' as const,
        detect: vi.fn<HandTracker['detect']>(() => null),
        close: vi.fn(),
    }
    const env: SwingEnv = {
        createTracker: vi.fn(() => Promise.resolve(tracker)),
        loadCity: vi.fn(() => Promise.resolve(city)),
        createRenderer: vi.fn(() => renderer as SwingRenderer),
        requestFrame: (callback) => {
            pending = callback
            return 1
        },
        cancelFrame: vi.fn(() => {
            pending = null
        }),
        now: () => time,
        keys,
        ...overrides,
    }
    const video = { readyState: 4, videoWidth: 640, videoHeight: 480, currentTime: 0 }
    const surfaces = {
        getVideo: () => video as HTMLVideoElement,
        getOverlay: () => document.createElement('canvas'),
        getScene: () => document.createElement('canvas'),
        getEffects: () => document.createElement('canvas'),
    }
    const controller = new SwingController({ guidedPreparation: false, ...env })
    /** Avança `ms` e roda o quadro pendente, como o `requestAnimationFrame`. */
    const tick = (ms = 16) => {
        time += ms
        video.currentTime += 1
        const callback = pending
        pending = null
        callback?.()
    }
    const press = (key: string) => keys.dispatchEvent(new KeyboardEvent('keydown', { key }))
    const release = (key: string) => keys.dispatchEvent(new KeyboardEvent('keyup', { key }))
    const lastState = (): SwingState => {
        const call = renderer.render.mock.calls.at(-1) as [SwingState] | undefined
        if (!call) throw new Error('nenhum quadro desenhado')
        return call[0]
    }
    return { controller, env, renderer, tracker, surfaces, tick, press, release, lastState }
}

async function playing(overrides: Partial<SwingEnv> = {}) {
    const game = setup(overrides)
    game.controller.attach(game.surfaces)
    await flush()
    return game
}

describe('SwingController', () => {
    it('carrega a cidade, cria o 3D e passa a jogar', async () => {
        const { controller, env, renderer, tick } = await playing()
        expect(env.createRenderer).toHaveBeenCalledTimes(1)
        tick()
        tick()
        tick(150)
        expect(renderer.render).toHaveBeenCalled()
        expect(controller.getSnapshot().phase).toBe('playing')
        expect(controller.getSnapshot().attribution).toBe('Dados do mapa de teste')
    })

    it('mostra o erro quando a cidade não carrega', async () => {
        const { controller } = await playing({ loadCity: () => Promise.reject(new Error('404')) })
        expect(controller.getSnapshot().phase).toBe('error')
        expect(controller.getSnapshot().failure).toMatch(/cidade/)
    })

    it('mostra o erro quando o 3D não inicia', async () => {
        const { controller } = await playing({
            createRenderer: () => {
                throw new Error('sem WebGL')
            },
        })
        expect(controller.getSnapshot().phase).toBe('error')
        expect(controller.getSnapshot().failure).toMatch(/3D/)
    })

    it('Espaço lança a teia e soltar a tecla a solta', async () => {
        const { controller, tick, press, release } = await playing()
        tick()
        press(' ')
        tick()
        tick()
        tick(150)
        expect(controller.getSnapshot().hud.webs).toBe(1)
        expect(controller.getSnapshot().hud.webAttached).toBe(true)
        release(' ')
        tick()
        tick(150)
        expect(controller.getSnapshot().hud.webAttached).toBe(false)
    })

    it('sem prédio na mira, a teia prende no céu e conta como acerto', async () => {
        const { controller, tick, press, release } = await playing()
        tick()
        press('ArrowDown')
        for (let i = 0; i < 80; i++) tick()
        release('ArrowDown')
        press(' ')
        tick()
        tick()
        tick(150)
        expect(controller.getSnapshot().lastThrow).toBe('hit')
        expect(controller.getSnapshot().hud.webAttached).toBe(true)
    })

    it('registra o lançamento que prendeu', async () => {
        const { controller, tick, press } = await playing()
        tick()
        press(' ')
        tick()
        tick()
        tick(150)
        expect(controller.getSnapshot().lastThrow).toBe('hit')
    })

    it('as setas giram a câmera', async () => {
        const { tick, press, lastState } = await playing()
        tick()
        press('ArrowRight')
        for (let i = 0; i < 30; i++) tick()
        expect(lastState().yaw).toBeGreaterThan(0.5)
    })

    it('ignora outras teclas', async () => {
        const { tick, press, lastState } = await playing()
        tick()
        press('a')
        for (let i = 0; i < 10; i++) tick()
        expect(lastState().yaw).toBe(0)
    })

    it('o gesto ILoveYou da câmera lança a teia', async () => {
        const { controller, tracker, tick } = await playing()
        tracker.detect.mockReturnValue(hand(0.5, { name: 'ILoveYou', score: 0.9 }))
        controller.setCamera(true)
        await flush()
        tick()
        tick()
        tick()
        tick(150)
        const snapshot = controller.getSnapshot()
        expect(snapshot.trackerStatus).toBe('ready')
        expect(snapshot.handVisible).toBe(true)
        expect(snapshot.gestureHeld).toBe(true)
        expect(snapshot.hud.webAttached).toBe(true)
    })

    it('a mão não gira a câmera: a câmera é automática', async () => {
        const { controller, tracker, tick, lastState } = await playing()
        tracker.detect.mockReturnValue(hand(0.2))
        controller.setCamera(true)
        await flush()
        tick()
        for (let i = 0; i < 20; i++) tick()
        expect(lastState().yaw).toBe(0)
    })

    it('mão perdida solta a teia depois da tolerância', async () => {
        const { controller, tracker, tick } = await playing()
        tracker.detect.mockReturnValue(hand(0.5, { name: 'ILoveYou', score: 0.9 }))
        controller.setCamera(true)
        await flush()
        for (let i = 0; i < 4; i++) tick()
        tracker.detect.mockReturnValue(null)
        for (let i = 0; i < 30; i++) tick()
        tick(150)
        expect(controller.getSnapshot().gestureHeld).toBe(false)
        expect(controller.getSnapshot().handVisible).toBe(false)
    })

    it('se o detector falha, o teclado continua jogando', async () => {
        const { controller, tick, press } = await playing({
            createTracker: () => Promise.reject(new Error('sem modelo')),
        })
        controller.setCamera(true)
        await flush()
        expect(controller.getSnapshot().trackerStatus).toBe('error')
        expect(controller.getSnapshot().trackerFailure).toBe('sem modelo')
        tick()
        press(' ')
        tick()
        tick()
        tick(150)
        expect(controller.getSnapshot().hud.webs).toBe(1)
    })

    it('restart volta ao início e zera as teias', async () => {
        const { controller, tick, press } = await playing()
        tick()
        press(' ')
        tick()
        tick()
        tick(150)
        controller.restart()
        expect(controller.getSnapshot().hud.webs).toBe(0)
    })

    it('detach libera o 3D e o detector e para de ouvir o teclado', async () => {
        const { controller, renderer, tracker, env, tick, press } = await playing()
        controller.setCamera(true)
        await flush()
        controller.detach()
        expect(renderer.dispose).toHaveBeenCalledTimes(1)
        expect(tracker.close).toHaveBeenCalledTimes(1)
        expect(env.cancelFrame).toHaveBeenCalled()
        press(' ')
        tick()
        tick(150)
        expect(controller.getSnapshot().hud.webs).toBe(0)
    })

    it('resize repassa o tamanho ao 3D, antes e depois de criá-lo', async () => {
        const game = setup()
        game.controller.resize(800, 450)
        game.controller.attach(game.surfaces)
        await flush()
        expect(game.renderer.resize).toHaveBeenCalledWith(800, 450)
        game.controller.resize(1024, 576)
        expect(game.renderer.resize).toHaveBeenLastCalledWith(1024, 576)
    })
})


describe('SwingController cooperativo', () => {
    it('sends processed keyboard intent at 10Hz, reconciles snapshots and freezes during reconnection without resetting locally', async () => {
        const state = createSwingState({ x: 10, y: 90, z: -10 })
        const room: SwingRoomState = { roomCode: 'ABC123', cityId: 'aurora', cityVersion: 1, round: 1, tick: 1, status: 'playing', players: [{ id: 'one', nickname: 'Ana', connected: true, ready: true, rematchReady: false, state }], objectives: [] }
        let snapshot: SwingOnlineSnapshot = { connection: 'connected', room, access: { roomCode: 'ABC123', playerId: 'one', resumeToken: 'private' }, error: null, pending: false, stale: false }
        const sendInput = vi.fn<(input: SwingInput) => void>()
        const setOnline = vi.fn()
        const renderer = { resize: vi.fn(), render: vi.fn<(state: SwingState) => void>(), dispose: vi.fn(), setOnline }
        const game = await playing({ online: { getSnapshot: () => snapshot, sendInput }, createRenderer: vi.fn(() => renderer) })
        game.press(' ')
        for (let i = 0; i < 60; i++) game.tick(1000 / 60)
        expect(sendInput.mock.calls.length).toBeGreaterThanOrEqual(8)
        expect(sendInput.mock.calls.length).toBeLessThanOrEqual(10)
        const input = sendInput.mock.calls[0]?.[0]
        expect(input?.held.center).toBe(true)
        expect(input).not.toHaveProperty('position')
        expect(input).not.toHaveProperty('landmarks')
        snapshot = { ...snapshot, connection: 'disconnected', room: { ...room, tick: 2, status: 'paused', players: [{ ...room.players[0], state: { ...state, position: { x: 50, y: 90, z: -10 } } }] } }
        game.tick()
        const frozen = structuredClone(renderer.render.mock.calls.at(-1)?.[0])
        const sent = sendInput.mock.calls.length
        game.tick(200)
        expect(sendInput).toHaveBeenCalledTimes(sent)
        expect(renderer.render.mock.calls.at(-1)?.[0]).toEqual(frozen)
        game.controller.restart()
        game.tick()
        expect(renderer.render.mock.calls.at(-1)?.[0]).toEqual(frozen)
        expect(game.env.createRenderer).toHaveBeenCalledTimes(1)
        expect(setOnline).toHaveBeenCalled()
        snapshot = { ...snapshot, connection: 'connected', room: { ...room, round: 2, tick: 0, players: [{ ...room.players[0], state: createSwingState({ x: 75, y: 90, z: -10 }) }] } }
        game.tick()
        expect(renderer.render.mock.calls.at(-1)?.[0].position.x).toBe(75)
        expect(game.env.createRenderer).toHaveBeenCalledTimes(1)
        game.controller.detach()
        expect(renderer.dispose).toHaveBeenCalledOnce()
    })
})

describe('preparação antes dos controles', () => {
    it('bloqueia teclas até escolha e confirmação explícita de teclado', async () => {
        const g = await playing({ guidedPreparation: true })
        g.press(' ');g.tick(150);g.tick(150)
        expect(g.controller.getSnapshot().hud.webs).toBe(0)
        expect(g.controller.getSnapshot().preparation.ready).toBe(false)
        g.controller.setControlMode('keyboard')
        g.controller.confirmPreparation()
        g.tick(150)
        expect(g.controller.getSnapshot().hud.webs).toBe(0)
        g.release(' ');g.press(' ');g.tick(150);g.tick(150)
        expect(g.controller.getSnapshot().hud.webs).toBe(1)
        g.controller.restart();g.press(' ');g.tick(150)
        expect(g.controller.getSnapshot().hud.webs).toBe(0)
        expect(g.controller.getSnapshot().preparation.ready).toBe(false)
        g.controller.detach()
    })
})

it.each([false, true])('executa o percurso facial e respeita a entrada explícita quando exigida (%s)', async (confirmGestureEntry) => {
    const makePalm=(positive=false): TrackedHand => {
        const landmarks=Array.from({length:21},()=>({x:.5,y:.5}))
        landmarks[0]={x:.5,y:.8}
        for(const [base,tip,x] of [[5,8,.4],[9,12,.5],[13,16,.6],[17,20,.7]]){
            landmarks[base]={x,y:.6};landmarks[tip]={x,y:positive?.62:.25}
        }
        landmarks[2]={x:.35,y:.65};landmarks[3]={x:.35,y:.48};landmarks[4]={x:.35,y:positive?.25:.5}
        return {landmarks}
    }
    let orientation={yaw:0,pitch:0}
    const faceTracker={delegate:'CPU' as const,detect:()=>({orientation,landmarks:[{x:.4,y:.3},{x:.6,y:.7}]}),close:vi.fn()}
    const g=await playing({guidedPreparation:true,confirmGestureEntry,createFaceTracker:()=>Promise.resolve(faceTracker)})
    g.controller.setCamera(true);await flush()
    const hold=(yaw:number,pitch:number,n=8)=>{orientation={yaw,pitch};for(let i=0;i<n;i++)g.tick(60)}
    hold(0,0,22)
    expect(g.controller.getSnapshot().preparation.step).toBe('left')
    hold(-.2,0);hold(0,0);hold(.2,0);hold(0,0);hold(0,.2);hold(0,0);hold(0,-.2);hold(0,0)
    expect(g.controller.getSnapshot().preparation.step).toBe('hands')
    g.tracker.detect.mockReturnValue(makePalm());hold(0,0,12)
    expect(g.controller.getSnapshot().preparation.step).toBe('confirm')
    g.tracker.detect.mockReturnValue(makePalm(true));hold(0,0,18)
    expect(g.controller.getSnapshot().preparation.step).toBe('release')
    expect(g.controller.getSnapshot().hud.webs).toBe(0)
    g.tracker.detect.mockReturnValue(makePalm());hold(0,0,8)
    expect(g.controller.getSnapshot().preparation.step).toBe('ready')
    expect(g.controller.getSnapshot().preparation.ready).toBe(!confirmGestureEntry)
    if (confirmGestureEntry) {
        g.press(' ');hold(0,0,8);g.release(' ')
        expect(g.controller.getSnapshot().hud.webs).toBe(0)
        g.controller.confirmPreparation()
        hold(0,0)
        expect(g.controller.getSnapshot().preparation.ready).toBe(true)
    }
    expect(g.controller.getSnapshot().hud.webs).toBe(0)
    g.press(' ');hold(0,0,8)
    expect(g.controller.getSnapshot().hud.webs).toBe(1)
    g.controller.detach()
})
