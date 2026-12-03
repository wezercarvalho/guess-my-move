import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { type CityCatalog } from './cityCatalog.js'
import { SwingApp } from './SwingApp.js'

const catalog: CityCatalog = {
    version: 1,
    maps: [
        {
            id: 'midtown',
            name: 'Midtown Manhattan',
            region: 'Nova York, Estados Unidos',
            description: 'Torres altas e avenidas largas.',
            file: 'swing/midtown.json',
            spawnHeight: 90,
            attribution: 'Dados do mapa © colaboradores do OpenStreetMap (ODbL)',
            recommended: true,
        },
        {
            id: 'paulista',
            name: 'Avenida Paulista',
            region: 'São Paulo, Brasil',
            description: 'Torres modernas numa avenida densa.',
            file: 'swing/paulista.json',
            spawnHeight: 55,
            attribution: 'Dados do mapa © colaboradores do OpenStreetMap (ODbL)',
        },
        {
            id: 'santa-maria',
            name: 'Santa Maria',
            region: 'Rio Grande do Sul, Brasil',
            description: 'Centro urbano no coração do Rio Grande do Sul.',
            file: 'swing/santa-maria.json',
            spawnHeight: 20,
            attribution: 'Dados do mapa © colaboradores do OpenStreetMap (ODbL)',
        },
    ],
}

const city = (name: string) => ({
    version: 1 as const,
    name,
    attribution: 'Dados do mapa © colaboradores do OpenStreetMap (ODbL)',
    bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
    buildings: [{ height: 300, ring: [-10, -50, 10, -50, 10, -40, -10, -40] }],
    roads: [],
})

function deps() {
    const loadCity = vi.fn((map: { name: string }) => Promise.resolve(city(map.name)))
    const dispose = vi.fn()
    return {
        loadCity,
        dispose,
        value: {
            createTracker: () => Promise.reject(new Error('não usado')),
            createFaceTracker: () => Promise.reject(new Error('não usado')),
            loadCity,
            createRenderer: () => ({ resize: vi.fn(), render: vi.fn(), project: vi.fn(), dispose }),
            requestFrame: () => 1,
            cancelFrame: () => undefined,
            now: () => 1000,
            keys: new EventTarget(),
        },
    }
}

afterEach(() => {
    window.history.replaceState(null, '', '/swing.html')
    vi.restoreAllMocks()
})

describe('SwingApp: seleção antes do jogo', () => {
    it('mostra os mapas antes de montar a partida', async () => {
        const game = deps()
        render(<SwingApp loadCatalog={() => Promise.resolve(catalog)} deps={game.value} />)
        expect(await screen.findByRole('heading', { name: /escolha o modo/i })).toBeInTheDocument()
        expect(screen.queryByRole('heading', { name: 'Treino' })).not.toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: /viajante/i }))
        expect(screen.getByRole('heading', { name: 'Midtown Manhattan' })).toBeInTheDocument()
        expect(screen.queryByRole('heading', { name: 'Avenida Paulista' })).not.toBeInTheDocument()
        expect(screen.queryByRole('heading', { name: 'Santa Maria' })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /iniciar treino/i })).not.toBeInTheDocument()
        expect(game.loadCity).not.toHaveBeenCalled()
    })

    it('abre Midtown no Viajante e volta à seleção ao cancelar a preparação', async () => {
        const game = deps()
        render(<SwingApp loadCatalog={() => Promise.resolve(catalog)} deps={game.value} />)
        fireEvent.click(await screen.findByRole('button', { name: /viajante/i }))
        fireEvent.click(screen.getByRole('button', { name: /viajar por midtown manhattan/i }))
        await waitFor(() => expect(game.loadCity).toHaveBeenCalledWith(catalog.maps[0]))
        expect(await screen.findByRole('heading', { level: 1, name: 'Calibrar controles' })).toBeInTheDocument()
        expect(screen.getByText(/Midtown Manhattan · Nova York, Estados Unidos/)).toBeInTheDocument()
        expect(new URL(window.location.href).searchParams.get('city')).toBe('midtown')

        fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
        expect(await screen.findByRole('heading', { name: /escolha o mapa/i })).toBeInTheDocument()
        expect(game.dispose).toHaveBeenCalled()
        expect(new URL(window.location.href).searchParams.get('city')).toBeNull()
    })

    it('oferece somente Midtown para criar salas no Cooperativo online', async () => {
        render(<SwingApp loadCatalog={() => Promise.resolve(catalog)} deps={deps().value} />)
        fireEvent.click(await screen.findByRole('button', { name: /abrir cooperativo online/i }))
        expect(screen.getByText('Midtown Manhattan')).toBeInTheDocument()
        expect(screen.queryByText(/aurora|avenida paulista|santa maria/i)).not.toBeInTheDocument()
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    })

    it('abre diretamente um id válido da URL', async () => {
        window.history.replaceState(null, '', '/swing.html?city=midtown')
        const game = deps()
        render(<SwingApp loadCatalog={() => Promise.resolve(catalog)} deps={game.value} />)
        await waitFor(() => expect(game.loadCity).toHaveBeenCalledWith(catalog.maps[0]))
        expect(screen.queryByRole('heading', { name: /escolha o mapa/i })).not.toBeInTheDocument()
    })

    it('id desconhecido na URL volta à seleção sem derivar um caminho', async () => {
        window.history.replaceState(null, '', '/swing.html?city=../../secret')
        const game = deps()
        render(<SwingApp loadCatalog={() => Promise.resolve(catalog)} deps={game.value} />)
        expect(await screen.findByRole('heading', { name: /escolha o modo/i })).toBeInTheDocument()
        expect(game.loadCity).not.toHaveBeenCalled()
    })

    it('mostra falha curta quando o catálogo não carrega e permite tentar novamente', async () => {
        let calls = 0
        const loadCatalog = vi.fn(() => {
            calls++
            return calls === 1 ? Promise.reject(new Error('HTTP 500')) : Promise.resolve(catalog)
        })
        render(<SwingApp loadCatalog={loadCatalog} deps={deps().value} />)
        expect(await screen.findByRole('alert')).toHaveTextContent(/não foi possível carregar os mapas/i)
        fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }))
        expect(await screen.findByRole('heading', { name: /escolha o modo/i })).toBeInTheDocument()
    })
    it.each(['?mode=training', '?city=aurora', '?city=paulista', '?city=santa-maria'])(
        'volta à seleção para uma entrada local desativada (%s)',
        async (query) => {
            window.history.replaceState(null, '', `/swing.html${query}&delegate=cpu`)
            const game = deps()
            render(<SwingApp loadCatalog={() => Promise.resolve(catalog)} deps={game.value} />)
            expect(await screen.findByRole('heading', { name: /escolha o modo/i })).toBeInTheDocument()
            expect(screen.queryByRole('heading', { name: 'Treino' })).not.toBeInTheDocument()
            expect(game.loadCity).not.toHaveBeenCalled()
            expect(new URL(window.location.href).search).toBe('?delegate=cpu')
        },
    )
})
