import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { HomePage } from './HomePage.js'

describe('HomePage', () => {
    it('mostra apenas Bolinhas de gude e Arranha-Teia no menu de jogos', () => {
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

    it('o card das bolinhas de gude leva a marbles.html', () => {
        render(<HomePage />)
        const card = screen.getByRole('article', { name: /bolinhas de gude/i })
        expect(
            within(card).getByText(/Bete, Triângulo e Cova/i),
        ).toBeInTheDocument()
        expect(
            within(card).getByRole('link', { name: /jogar/i }),
        ).toHaveAttribute('href', 'marbles.html')
    })

    it('o card do Arranha-Teia leva a swing.html', () => {
        render(<HomePage />)
        const card = screen.getByRole('article', { name: /arranha-teia/i })
        expect(within(card).getByText(/escolha a cidade/i)).toBeInTheDocument()
        expect(
            within(card).getByRole('link', { name: /jogar/i }),
        ).toHaveAttribute('href', 'swing.html')
    })

    it('avisa que tudo roda no navegador, sem enviar imagens', () => {
        render(<HomePage />)
        expect(screen.getByRole('note')).toHaveTextContent(/nada é enviado/i)
    })
})

it('oferece acesso local às licenças e atribuições', () => {
    render(<HomePage />)
    expect(
        screen.getByRole('link', { name: /licenças e atribuições/i }),
    ).toHaveAttribute('href', 'third-party.html')
})
