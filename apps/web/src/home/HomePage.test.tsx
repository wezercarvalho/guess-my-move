import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { HomePage } from './HomePage.js'

describe('HomePage', () => {
    it('mostra apenas Bolita e Teia Urbana no menu de jogos', () => {
        render(<HomePage />)
        expect(
            screen.getByRole('heading', {
                level: 1,
                name: /jogue com as mãos/i,
            }),
        ).toBeInTheDocument()
        const menu = screen.getByRole('region', { name: /escolha seu jogo/i })
        expect(within(menu).getAllByRole('article')).toHaveLength(2)
        expect(
            screen.queryByRole('link', { name: /cartas|violão no ar/i }),
        ).not.toBeInTheDocument()
    })

    it('o card de Bolita leva a marbles.html', () => {
        render(<HomePage />)
        const card = screen.getByRole('article', { name: /bolita/i })
        expect(
            within(card).getByText(/Bete, Triângulo e Cova/i),
        ).toBeInTheDocument()
        expect(
            within(card).getByRole('link', { name: /jogar/i }),
        ).toHaveAttribute('href', 'marbles.html')
    })

    it('o card de Teia Urbana leva a swing.html', () => {
        render(<HomePage />)
        const card = screen.getByRole('article', { name: /teia urbana/i })
        expect(within(card).getByText(/escolha a cidade/i)).toBeInTheDocument()
        expect(
            within(card).getByRole('link', { name: /jogar/i }),
        ).toHaveAttribute('href', 'swing.html')
    })

    it('omite o aviso de privacidade e o texto sobre a webcam na tela inicial', () => {
        render(<HomePage />)
        expect(screen.queryByRole('note')).not.toBeInTheDocument()
        expect(screen.queryByText(/a webcam capta/i)).not.toBeInTheDocument()
    })
})

it('oferece acesso local às licenças e atribuições', () => {
    render(<HomePage />)
    expect(
        screen.getByRole('link', { name: /licenças e atribuições/i }),
    ).toHaveAttribute('href', 'third-party.html')
})
