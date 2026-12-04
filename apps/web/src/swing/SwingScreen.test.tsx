import { type City } from '@guess-my-move/swing'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type SwingRenderer } from './cityRenderer.js'
import { SwingScreen } from './SwingScreen.js'
import { type SwingDeps } from './useSwingGame.js'
import { createFakeStream } from '../test-utils/fakeMedia.js'

/** Prédio alto 40 m à frente do ponto de partida. */
const city: City = {
    version: 1,
    name: 'teste',
    attribution: 'Dados do mapa © colaboradores do OpenStreetMap (ODbL)',
    bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
    buildings: [{ height: 300, ring: [-10, -50, 10, -50, 10, -40, -10, -40] }],
    roads: [],
}

beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

afterEach(() => {
    localStorage.removeItem('gmm.swing.visual')
    vi.restoreAllMocks()
})

function harness(overrides: SwingDeps = {}) {
    let nowMs = 1000
    let queued: (() => void) | null = null
    const keys = new EventTarget()
    const resize = vi.fn()
    const renderer: SwingRenderer = { resize, render: vi.fn(), dispose: vi.fn() }
    const deps: SwingDeps = {
        guidedPreparation: false,
        loadCity: () => Promise.resolve(city),
        createRenderer: () => renderer,
        now: () => nowMs,
        requestFrame: (callback) => {
            queued = callback
            return 1
        },
        cancelFrame: () => {
            queued = null
        },
        keys,
        ...overrides,
    }
    return {
        deps,
        resize,
        press: (key: string) => keys.dispatchEvent(new KeyboardEvent('keydown', { key })),
        run(count = 1, stepMs = 16) {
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

async function openGame(h = harness()) {
    render(<SwingScreen cameraGetUserMedia={null} deps={h.deps} />)
    await waitFor(() => {
        expect(screen.getByTestId('game-status')).toHaveTextContent(/pose de teia/i)
    })
    return h
}

function openSettings() {
    fireEvent.click(screen.getByRole('button', { name: 'Ajustes' }))
}

function openCamera() {
    openSettings()
    fireEvent.click(screen.getByRole('button', { name: 'Ver prévia da câmera' }))
}

describe('SwingScreen', () => {
    it('troca a aparência no mesmo campo, guarda a escolha e permite repetir após falha', async () => {
        const setVisual = vi.fn<(visual: 'classic' | 'detailed') => Promise<boolean>>()
            .mockResolvedValueOnce(true)
            .mockRejectedValueOnce(new Error('falha da arte'))
            .mockResolvedValue(true)
        const createRenderer = vi.fn(() => ({ resize: vi.fn(), render: vi.fn(), dispose: vi.fn(), setVisual }))
        await openGame(harness({ createRenderer }))
        const canvas = screen.getByRole('img', { name: /vista em primeira pessoa/i })
        const detailed = screen.getByRole('radio', { name: 'Detalhado' })
        expect(screen.getByRole('radio', { name: 'Clássico' })).toBeChecked()
        fireEvent.click(detailed)
        await waitFor(() => expect(screen.getByText(/hora azul indisponível/i)).toBeInTheDocument())
        expect(screen.getByRole('radio', { name: 'Clássico' })).toBeChecked()
        expect(canvas).toBeInTheDocument()

        fireEvent.click(detailed)
        await waitFor(() => expect(canvas.closest('dialog')).toHaveAttribute('data-visual', 'detailed'))
        expect(localStorage.getItem('gmm.swing.visual')).toBe('detailed')
        expect(createRenderer).toHaveBeenCalledOnce()
    })

    it('mostra o título, a frase de apoio e o crédito do mapa', async () => {
        await openGame()
        expect(screen.getByRole('heading', { level: 1, name: 'Teia Urbana' })).toBeInTheDocument()
        expect(screen.getByText(/Midtown Manhattan · Nova York, Estados Unidos/i)).toBeInTheDocument()
        expect(screen.getByTestId('map-credit')).toHaveTextContent(/OpenStreetMap \(ODbL\)/)
        expect(screen.getByRole('link', { name: /OpenStreetMap/ })).toHaveAttribute('href', 'swing/LICENSE.txt')
    })

    it('começa com o status de carregamento da cidade', () => {
        render(
            <SwingScreen
                cameraGetUserMedia={null}
                deps={harness({ loadCity: () => new Promise(() => undefined) }).deps}
            />,
        )
        expect(screen.getByTestId('game-status')).toHaveTextContent(/carregando a cidade/i)
    })

    it('Espaço lança a teia: contador, status e etapa do guia mudam', async () => {
        const h = await openGame()
        h.run(2)
        h.press(' ')
        h.run(3)
        h.run(1, 150)
        await waitFor(() => {
            expect(screen.getByTestId('web-counter')).toHaveTextContent('Teias: 1')
        })
        expect(screen.getByTestId('game-status')).toHaveTextContent(/balançando/i)
        fireEvent.click(screen.getByRole('button', { name: 'Como jogar' }))
        const guide = screen.getByRole('list', { name: /como jogar/i })
        const current = within(guide).getAllByRole('listitem').find((item) => item.getAttribute('aria-current') === 'step')
        expect(current).toHaveTextContent(/punho fechado puxa/i)
        expect(screen.getByTestId('hud-web')).toHaveTextContent(/centro|esquerda|direita/)
    })

    it('Z lança à esquerda e o medidor mostra a mão da teia', async () => {
        const h = await openGame()
        h.run(2)
        h.press('z')
        h.run(3)
        h.run(1, 150)
        await waitFor(() => {
            expect(screen.getByTestId('hud-web')).toHaveTextContent('esquerda')
        })
    })

    it('Z e X juntos prendem as duas teias e o medidor diz as duas', async () => {
        const h = await openGame()
        h.run(2)
        h.press('z')
        h.press('x')
        h.run(3)
        h.run(1, 150)
        await waitFor(() => {
            expect(screen.getByTestId('hud-web')).toHaveTextContent('as duas')
            expect(screen.getByTestId('web-counter')).toHaveTextContent('Teias: 2')
        })
    })

    it('sem teia o medidor diz solta', async () => {
        await openGame()
        expect(screen.getByTestId('hud-web')).toHaveTextContent('solta')
    })

    it('mostra velocidade e altura do jogador', async () => {
        const h = await openGame()
        h.run(2)
        h.run(1, 150)
        await waitFor(() => {
            expect(screen.getByTestId('hud-altitude')).toHaveTextContent(/^\d+ m$/)
        })
        expect(screen.getByTestId('hud-speed')).toHaveTextContent(/^\d+ km\/h$/)
        expect(screen.getByTestId('hud-altitude')).not.toHaveTextContent(/^0 m$/)
    })

    it('a depuração das mãos começa recolhida e abre com o botão', async () => {
        await openGame()
        expect(screen.queryByRole('button', { name: 'Depuração' })).not.toBeInTheDocument()
        openSettings()
        const toggle = screen.getByRole('button', { name: 'Depuração' })
        expect(screen.queryByRole('region', { name: 'Depuração' })).not.toBeInTheDocument()
        fireEvent.click(toggle)
        expect(screen.getByRole('region', { name: 'Depuração' })).toHaveTextContent(/Nenhuma mão/i)
    })

    it('sem câmera, a dica manda usar o teclado', async () => {
        await openGame()
        expect(screen.getByTestId('guide-hint')).toHaveTextContent(/Sem câmera.*Z e X/i)
    })

    it('Reiniciar passeio zera o contador de teias', async () => {
        const h = await openGame()
        h.run(2)
        h.press(' ')
        h.run(3)
        h.run(1, 150)
        await waitFor(() => {
            expect(screen.getByTestId('web-counter')).toHaveTextContent('Teias: 1')
        })
        openSettings()
        fireEvent.click(screen.getByRole('button', { name: /reiniciar passeio/i }))
        expect(screen.getByTestId('web-counter')).toHaveTextContent('Teias: 0')
    })

    it('mostra o motivo quando a cidade não carrega e bloqueia o botão', async () => {
        render(
            <SwingScreen
                cameraGetUserMedia={null}
                deps={harness({ loadCity: () => Promise.reject(new Error('HTTP 404')) }).deps}
            />,
        )
        expect(await screen.findByRole('alert')).toHaveTextContent(/HTTP 404/)
        openSettings()
        expect(screen.getByRole('button', { name: /reiniciar passeio/i })).toBeDisabled()
    })

    it('avisa que a câmera é processada no navegador', async () => {
        await openGame()
        openCamera()
        expect(screen.getByRole('note')).toHaveTextContent(/nada é enviado/i)
    })

    it('mostra a legenda de teclado em Como jogar', async () => {
        await openGame()
        expect(screen.queryByTestId('keyboard-legend')).not.toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Como jogar' }))
        const legend = screen.getByTestId('keyboard-legend')
        expect(legend).toHaveTextContent('Espaço')
        expect(legend).toHaveTextContent('lança (centro)')
        expect(legend).toHaveTextContent('Z')
        expect(legend).toHaveTextContent('X')
        expect(legend).toHaveTextContent('C')
        expect(legend).toHaveTextContent('puxa')
        expect(legend).toHaveTextContent('olham')
    })

    it('as mensagens ficam dentro do palco, não na coluna lateral', async () => {
        await openGame()
        const feedback = screen.getByTestId('swing-feedback')
        expect(feedback.closest('.swing-stage')).not.toBeNull()
        expect(feedback.closest('.swing-side')).toBeNull()
    })

    it('uma teia presa avisa a mão sobre o jogo', async () => {
        const h = await openGame()
        h.run(2)
        h.press(' ')
        h.run(3)
        h.run(1, 150)
        await waitFor(() => {
            expect(within(screen.getByTestId('swing-feedback')).getByText('Teia presa: centro')).toBeInTheDocument()
        })
    })

    it('mantém controles experimentais ocultos na partida e nos ajustes', async () => {
        await openGame()
        openSettings()
        expect(screen.getByRole('button', { name: 'Recalibrar controles' })).toBeInTheDocument()
        expect(screen.queryByText(/Direção do olhar|Controle ocular|Sensibilidade do rosto/)).not.toBeInTheDocument()
    })

})


describe('regressão de redimensionamento durante o HUD', () => {
    it('atualiza HUD sem recriar o observador nem redimensionar o canvas', async () => {
        const observe = vi.fn()
        const disconnect = vi.fn()
        vi.stubGlobal('ResizeObserver', class { observe = observe; disconnect = disconnect })
        try {
            const h = await openGame()
            const observations = observe.mock.calls.length
            const resizes = h.resize.mock.calls.length
            h.run(20, 120)
            expect(observe).toHaveBeenCalledTimes(observations)
            expect(h.resize).toHaveBeenCalledTimes(resizes)
        } finally { vi.unstubAllGlobals() }
    })
})


it('guia rosto e duas mãos por padrão e permite escolher teclado sem câmera', async () => {
    const h = harness({ guidedPreparation: true })
    render(<SwingScreen cameraGetUserMedia={null} deps={h.deps} />)
    await screen.findByRole('heading', { name: 'Calibrar controles' })
    expect(screen.getByRole('heading', { name: 'Prepare os controles' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ativar câmera' })).toBeInTheDocument()
    expect(screen.queryByText(/Controle ocular/)).not.toBeInTheDocument()
    h.press(' '); h.run(3, 150)
    expect(screen.getByTestId('web-counter')).toHaveTextContent('Teias: 0')
    fireEvent.click(screen.getByRole('button', { name: 'Trocar controle' }))
    expect(screen.getByRole('radio', { name: 'Rosto e duas mãos' })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: 'Somente teclado' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar com teclado' }))
    h.run(2, 150); h.press(' '); h.run(3, 150)
    expect(screen.getByTestId('web-counter')).toHaveTextContent('Teias: 1')
})

it('reutiliza a câmera ao abrir e fechar a prévia durante o jogo', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const { stream } = createFakeStream()
    const h = harness({
        createTracker: () => Promise.resolve({ delegate: 'CPU', detect: () => null, close() {} }),
        createFaceTracker: () => Promise.resolve({ delegate: 'CPU', detect: () => null, close() {} }),
    })
    render(<SwingScreen cameraGetUserMedia={() => Promise.resolve(stream)} deps={h.deps} />)
    await screen.findByText(/Faça a pose de teia para saltar/)
    openCamera()
    const video = screen.getByTestId('camera-preview') as HTMLVideoElement
    fireEvent.click(screen.getByRole('button', { name: 'Ativar câmera' }))
    await screen.findByRole('button', { name: 'Parar câmera' })
    expect(video.srcObject).toBe(stream)
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.getByTestId('camera-preview')).toBe(video)
    expect(video.srcObject).toBe(stream)
})

it('expande a cidade preservando o canvas e oferece uma dica dispensável', async () => {
    await openGame()
    const stage = screen.getByTestId('swing-stage')
    fireEvent.click(screen.getByRole('button', { name: 'Tela cheia' }))
    expect(screen.getByRole('button', { name: 'Sair da tela cheia' })).toBeInTheDocument()
    expect(screen.getByTestId('swing-stage')).toBe(stage)
    fireEvent.click(screen.getByRole('button', { name: 'Ignorar' }))
    expect(screen.queryByText(/Gire o celular/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sair da tela cheia' }))
    expect(screen.getByTestId('swing-stage')).toBe(stage)
})

it('orienta a direção, recupera o enquadramento e deixa baixar as mãos para entrar', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const { stream } = createFakeStream()
    let orientation: { yaw: number; pitch: number } | null = { yaw: 0, pitch: 0 }
    const detectFace = vi.fn(() =>
        orientation
            ? { orientation, landmarks: [{ x: 0.4, y: 0.3 }, { x: 0.6, y: 0.7 }] }
            : null,
    )
    const palm = (x: number) => {
        const landmarks = Array.from({ length: 21 }, () => ({ x, y: 0.5 }))
        landmarks[0] = { x, y: 0.8 }
        for (const [base, tip, dx] of [[5, 8, -0.09], [9, 12, 0], [13, 16, 0.08], [17, 20, 0.14]] as const) {
            landmarks[base] = { x: x + dx, y: 0.6 }
            landmarks[tip] = { x: x + dx, y: 0.25 }
        }
        return { landmarks }
    }
    let hands: ReturnType<typeof palm>[] = []
    const h = harness({
        guidedPreparation: true,
        createTracker: () => Promise.resolve({
            delegate: 'CPU',
            detect: () => null,
            detectAll: () => hands,
            close() {},
        }),
        createFaceTracker: () => Promise.resolve({
            delegate: 'CPU',
            detect: detectFace,
            close() {},
        }),
    })
    render(<SwingScreen cameraGetUserMedia={() => Promise.resolve(stream)} deps={h.deps} />)
    const video = screen.getByTestId('camera-preview') as HTMLVideoElement
    let frame = 0
    Object.defineProperties(video, {
        readyState: { value: 4 },
        videoWidth: { value: 640 },
        videoHeight: { value: 480 },
        currentTime: { get: () => ++frame },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Ativar câmera' }))
    await screen.findByRole('button', { name: 'Parar câmera' })
    h.run(24, 60)
    const direction = screen.getByRole('heading', { name: 'Vire a cabeça para a esquerda' })
    expect(direction.compareDocumentPosition(video) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Progresso da etapa' })).toBeInTheDocument()
    orientation = null
    h.run(4, 60)
    expect(screen.getByRole('heading', { name: 'Reposicione-se na câmera' })).toBeInTheDocument()
    expect(screen.getByText('Aguardando rosto no quadro')).toBeInTheDocument()
    orientation = { yaw: 0, pitch: 0 }
    h.run(4, 60)
    expect(screen.getByRole('heading', { name: 'Vire a cabeça para a esquerda' })).toBeInTheDocument()
    for (const pose of [
        { yaw: -0.2, pitch: 0 },
        { yaw: 0.2, pitch: 0 },
        { yaw: 0, pitch: 0.2 },
        { yaw: 0, pitch: -0.2 },
    ]) {
        orientation = pose
        h.run(10, 60)
        expect(screen.getByRole('heading', { name: 'Volte ao centro' })).toBeInTheDocument()
        orientation = { yaw: 0, pitch: 0 }
        h.run(10, 60)
    }
    expect(screen.getByRole('heading', { name: 'Mostre as duas palmas abertas' })).toBeInTheDocument()
    hands = [palm(0.72)]
    h.run(14, 60)
    expect(screen.getByText('Palma reconhecida')).toBeInTheDocument()
    expect(screen.getByText('Mostre a palma inteira')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Entrar na cidade' })).not.toBeInTheDocument()
    hands = [palm(0.72), palm(0.31)]
    h.run(14, 60)
    const enter = screen.getByRole('button', { name: 'Entrar na cidade' })
    hands = []
    orientation = null
    h.run(36, 60)
    expect(enter).toBeEnabled()
    fireEvent.click(enter)
    expect(screen.getByTestId('game-status')).toHaveTextContent('Mostre as duas mãos à câmera para jogar.')
})
