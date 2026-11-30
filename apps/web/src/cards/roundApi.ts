import { pilotRevision } from '../realtime/pilotRelease.js'
import {
    cardRoundAccessSchema,
    cardRoundSnapshotSchema,
    type CardRoundAccess,
    type CardRoundSnapshot,
    type ObserveCardRound,
    type StartCardRound,
} from '@guess-my-move/core'

type RoutedAccess = CardRoundAccess & { readonly release?: string }

export interface CardRoundApi {
    start(
        this: void,
        command: StartCardRound,
        signal: AbortSignal,
    ): Promise<CardRoundAccess>
    observe(
        this: void,
        access: CardRoundAccess,
        command: ObserveCardRound,
        signal: AbortSignal,
    ): Promise<CardRoundSnapshot>
    cancel(this: void, access: CardRoundAccess): Promise<CardRoundSnapshot>
}

export function createCardRoundApi(
    request: typeof fetch = fetch,
): CardRoundApi {
    async function post(
        path: string,
        body: unknown,
        signal: AbortSignal,
        access?: RoutedAccess,
    ): Promise<Response> {
        const response = await request(`/api/cards/rounds${path}`, {
            method: 'POST',
            cache: 'no-store',
            credentials: 'omit',
            signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
            headers: {
                'Content-Type': 'application/json',
                ...(access ? { Authorization: `Bearer ${access.token}` } : {}),
                ...(access?.release ? { 'X-GMM-Release': access.release } : {}),
            },
            body: JSON.stringify(body),
        })
        if (!response.ok) throw new Error('Servidor de rodadas indisponível.')
        return response
    }
    return {
        async start(command, signal) {
            const response = await post('', command, signal)
            const access = cardRoundAccessSchema.parse(await response.json())
            const release = response.headers.get('X-GMM-Release')
            if (release && /^[0-9a-f]{40}$/.test(release))
                return { ...access, release }
            if (pilotRevision)
                throw new Error(
                    'Não foi possível identificar a revisão da rodada.',
                )
            return access
        },
        async observe(access, command, signal) {
            const response = await post(
                `/${encodeURIComponent(access.roundId)}/observe`,
                command,
                signal,
                access,
            )
            return cardRoundSnapshotSchema.parse(await response.json())
        },
        async cancel(access) {
            const response = await post(
                `/${encodeURIComponent(access.roundId)}/cancel`,
                {},
                AbortSignal.timeout(2000),
                access,
            )
            return cardRoundSnapshotSchema.parse(await response.json())
        },
    }
}
