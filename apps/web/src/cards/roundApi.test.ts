import { getCardById, toPublicCard } from '@guess-my-move/core'
import { expect, it, vi } from 'vitest'
import { createCardRoundApi } from './roundApi.js'

it('usa a revisão de cada rodada no observe e no cancel', async () => {
    const card = getCardById('wave-001')
    if (!card) throw new Error('Carta de teste indisponível')
    const round = {
        card: toPublicCard(card),
        state: 'detecting',
        elapsedMs: 0,
        maxDurationMs: 10000,
        score: 0,
    }
    const revisions = ['a'.repeat(40), 'b'.repeat(40)]
    const mock = vi.fn<typeof fetch>()
    for (const release of revisions) {
        mock.mockResolvedValueOnce(
            Response.json(
                {
                    roundId: 'c9a220bf-5c7d-40fc-b380-fc00d84f2732',
                    token: 'a'.repeat(32),
                    round,
                },
                { status: 201, headers: { 'X-GMM-Release': release } },
            ),
        )
    }
    mock.mockResolvedValueOnce(Response.json(round)).mockResolvedValueOnce(
        Response.json(round),
    )
    const api = createCardRoundApi(mock)
    const signal = new AbortController().signal
    const command = { cardId: 'wave-001', locale: 'pt-BR' as const }
    const first = await api.start(command, signal)
    const second = await api.start(command, signal)
    await api.observe(first, { seq: 1, angleDeg: 0 }, signal)
    await api.cancel(second)
    expect(
        new Headers(mock.mock.calls[2]?.[1]?.headers).get('X-GMM-Release'),
    ).toBe(revisions[0])
    expect(
        new Headers(mock.mock.calls[3]?.[1]?.headers).get('X-GMM-Release'),
    ).toBe(revisions[1])
})
