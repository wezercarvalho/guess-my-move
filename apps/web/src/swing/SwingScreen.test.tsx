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
    const steps = screen.getByRole('list', { name: 'Etapas de calibragem' })
    expect(within(steps).getByText('Rosto')).toHaveAttribute('aria-current', 'step')
    expect(within(steps).getByText('Mãos')).toBeInTheDocument()
    expect(within(steps).getByText('Confirmação')).toBeInTheDocument()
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
