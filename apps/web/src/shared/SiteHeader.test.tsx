import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'

import { SiteHeader } from './SiteHeader.js'

it.each([
    { props: {}, size: 32 },
    { props: { homeHref: './' }, size: 28 },
])('usa a marca animada e estática a $size px', ({ props, size }) => {
    const { container } = render(<SiteHeader {...props} />)
    const mark = container.querySelector('picture')
    expect(mark?.querySelector('source')).toHaveAttribute(
        'media',
        '(prefers-reduced-motion: no-preference)',
    )
    expect(mark?.querySelector('source')).toHaveAttribute(
        'srcset',
        '/brand/guess-my-move-mark-home.gif',
    )
    expect(mark?.querySelector('img')).toHaveAttribute(
        'src',
        '/brand/guess-my-move-mark.png',
    )
    expect(mark?.querySelector('img')).toHaveAttribute('width', String(size))
})

it('leva ao menu pelos dois links do cabeçalho do jogo', () => {
    render(<SiteHeader homeHref="./" />)
    const header = within(screen.getByRole('banner'))
    expect(header.getByRole('link', { name: 'Guess My Move' })).toHaveAttribute(
        'href',
        './',
    )
    expect(
        header.getByRole('link', { name: 'Voltar ao início' }),
    ).toHaveAttribute('href', './')
})
