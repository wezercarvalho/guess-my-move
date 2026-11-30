import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { setTimeout as delay } from 'node:timers/promises'
import { createReleaseRouter } from './release-router.mjs'
import { openController } from './slot-controller.mjs'
import { smoke } from './pilot-smoke.mjs'
import { roomSlot } from '../packages/core/dist/room-routing.js'

const { io } = createRequire(
    new URL('../apps/web/package.json', import.meta.url),
)('socket.io-client')
const [blue, green] = process.argv.slice(2)
const statePath = '/run/gmm/state.json'
const origin = 'https://guess-my-move.intersectlogic.com'
const upstreams = {
    blue: new URL('http://blue:8080'),
    green: new URL('http://green:8080'),
}
const token = process.env.GMM_METRICS_TOKEN
const cleanup = new Set()
const scenarios = [
    {
        namespace: '',
        event: 'room',
        command: { modeId: 'bete' },
        name: 'marbles',
    },
    {
        namespace: '/swing',
        event: 'swing',
        command: { cityId: 'paulista' },
        name: 'swing',
    },
]

async function connect(base, namespace, slot) {
    const socket = io(base + namespace, {
        transports: ['websocket'],
        reconnection: false,
        forceNew: true,
        timeout: 5000,
        extraHeaders: { Origin: origin },
        query: slot ? { slot } : {},
    })
    cleanup.add(socket)
    await new Promise((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
    })
    return socket
}

async function ack(socket, event, payload) {
    const result = await socket.timeout(5000).emitWithAck(event, payload)
    assert.equal(
        result.ok,
        true,
        `${event} falhou: ${JSON.stringify(result.error)}`,
    )
    return result.access
}

async function waitForHealth(slot) {
    for (let attempt = 0; attempt < 40; attempt++) {
        try {
            if (
                (
                    await fetch(new URL('/api/health', upstreams[slot]), {
                        signal: AbortSignal.timeout(1000),
                    })
                ).ok
            )
                return
        } catch {
            // O Compose ainda está iniciando.
        }
        await delay(250)
    }
    throw new Error(`Slot ${slot} não ficou saudável`)
}

const metrics = async (slot) => {
    const response = await fetch(new URL('/api/metrics', upstreams[slot]), {
        headers: { Authorization: `Bearer ${token}` },
    })
    assert.equal(response.status, 200)
    return response.json()
}

async function count(slot) {
    const { activeRooms, activeCardRounds } = await metrics(slot)
    assert(
        Number.isSafeInteger(activeRooms) &&
            Number.isSafeInteger(activeCardRounds),
    )
    return activeRooms + activeCardRounds
}

async function postCards(base, path, body, access, requestOrigin = origin) {
    return fetch(new URL('/api/cards/rounds' + path, base), {
        method: 'POST',
        headers: {
            Origin: requestOrigin,
            'Content-Type': 'application/json',
            ...(access
                ? {
                      Authorization: `Bearer ${access.token}`,
                      'X-GMM-Release': access.release,
                  }
                : {}),
        },
        body: JSON.stringify(body),
    })
}
const cardCommand = { cardId: 'wave-001', locale: 'pt-BR' }

async function startCards(base, revision) {
    const response = await postCards(base, '', cardCommand)
    assert.equal(response.status, 201)
    const release = response.headers.get('x-gmm-release')
    assert.equal(release, revision)
    return { ...(await response.json()), release }
}

await Promise.all([waitForHealth('blue'), waitForHealth('green')])
process.umask(0o077)
const router = createReleaseRouter({ stateFile: statePath, upstreams })
await new Promise((resolve) => router.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${router.address().port}`
const active = async () =>
    (await (await fetch(base + '/.well-known/guess-my-move-release')).json())
        .revision

try {
    const controller = await openController({
        statePath,
        start: async () => {},
        verify: (slot, revision) =>
            smoke({ url: upstreams[slot], origin, revision }),
        count,
        stop: async () => {},
        minRollbackMs: 0,
    })
    await controller.bootstrap(blue)
    assert.equal((await stat(statePath)).mode & 0o777, 0o644)
    assert.equal(await active(), blue)

    assert.equal(
        (
            await postCards(
                base,
                '',
                cardCommand,
                undefined,
                'https://unauthorized.example',
            )
        ).status,
        403,
    )
    const blueCard = await startCards(base, blue)
    assert.equal(await controller.deploy(green), true)
    const { activeRooms, activeCardRounds } = await metrics('blue')
    assert.deepEqual(
        { activeRooms, activeCardRounds },
        { activeRooms: 0, activeCardRounds: 1 },
    )
    assert.equal(await controller.drain(), false)
    assert.equal((await postCards(upstreams.blue, '', cardCommand)).status, 503)
    assert.equal(
        (
            await postCards(
                base,
                `/${blueCard.roundId}/observe`,
                { seq: 1, angleDeg: 0 },
                {
                    ...blueCard,
                    token: 'c'.repeat(32),
                },
            )
        ).status,
        401,
    )
    assert.equal(
        (
            await postCards(
                base,
                `/${blueCard.roundId}/cancel`,
                {},
                {
                    ...blueCard,
                    release: 'f'.repeat(40),
                },
            )
        ).status,
        404,
    )
    assert.equal(
        (
            await postCards(
                base,
                `/${blueCard.roundId}/observe`,
                { seq: 1, angleDeg: 0 },
                blueCard,
            )
        ).status,
        200,
    )
    assert.equal(
        (await postCards(base, `/${blueCard.roundId}/cancel`, {}, blueCard))
            .status,
        200,
    )
    assert.equal(
        await controller.drain(),
        false,
        'resultado final ainda é recuperável',
    )
    const expiryDeadline = Date.now() + 45_000
    while ((await metrics('blue')).activeCardRounds !== 0) {
        assert(
            Date.now() < expiryDeadline,
            'Rodada final não expirou no prazo de recuperação',
        )
        await delay(250)
    }
    assert.equal(await controller.drain(), true)
    assert.equal(
        (await postCards(base, `/${blueCard.roundId}/cancel`, {}, blueCard))
            .status,
        404,
    )
    assert.equal(await controller.deploy(blue), true)
    assert.equal(await controller.drain(), true)
    assert.equal(await active(), blue)

    async function create(base, game, nickname) {
        const socket = await connect(base, game.namespace)
        const access = await ack(socket, `${game.event}:create`, {
            ...game.command,
            nickname,
        })
        return { socket, access }
    }

    const original = []
    for (const game of scenarios) {
        const { socket, access } = await create(base, game, 'Ana')
        const waiting = await create(base, game, 'Ana')
        const guest = await connect(base, game.namespace, 'blue')
        const guestAccess = await ack(guest, `${game.event}:join`, {
            roomCode: access.roomCode,
            nickname: 'Bia',
        })
        const playing = new Promise((resolve, reject) => {
            const deadline = setTimeout(
                () => reject(new Error('Partida não iniciou')),
                5000,
            )
            socket.on(`${game.event}:state`, (room) => {
                if (room.status === 'playing') {
                    clearTimeout(deadline)
                    resolve()
                }
            })
        })
        await ack(socket, `${game.event}:ready`, { ready: true })
        await ack(guest, `${game.event}:ready`, { ready: true })
        await playing
        assert.equal(roomSlot(game.name, access.roomCode), 'blue')
        original.push({
            game,
            access,
            guest,
            guestAccess,
            waiting: waiting.access,
        })
    }
    assert.equal(await controller.deploy(green), true)
    assert.equal((await stat(statePath)).mode & 0o777, 0o644)
    assert.equal(await active(), green)
    const capabilities = await fetch(`${base}/api/capabilities`)
    assert.equal(capabilities.status, 200)
    const { games } = await capabilities.json()
    for (const game of scenarios) {
        const response = await fetch(new URL(games[game.name].contract, base))
        assert.equal(response.status, 200, game.name)
        await response.body.cancel()
    }
    assert.equal((await fetch(`${base}/api/metrics`)).status, 404)
    assert.equal(await controller.deploy('f'.repeat(40)), false)

    for (const { game, access, guest, guestAccess, waiting } of original) {
        const invited = await connect(base, game.namespace, 'blue')
        await ack(invited, `${game.event}:join`, {
            roomCode: waiting.roomCode,
            nickname: 'Bia',
        })

        guest.disconnect()
        await delay(200)
        const reconnect = await connect(base, game.namespace, 'blue')
        const resumed = await ack(reconnect, `${game.event}:resume`, {
            roomCode: access.roomCode,
            resumeToken: guestAccess.resumeToken,
        })
        assert.equal(resumed.roomCode, access.roomCode)

        const newSocket = await connect(base, game.namespace)
        const next = await ack(newSocket, `${game.event}:create`, {
            ...game.command,
            nickname: 'Cris',
        })
        assert.equal(roomSlot(game.name, next.roomCode), 'green')
    }
    assert.equal((await metrics('blue')).activeRooms, 4)
    assert.equal(await count('green'), 2)
    const oldAsset = await fetch(
        `${base}/_releases/${blue}/swing/paulista.json`,
    )
    assert.equal(oldAsset.status, 200)
    await oldAsset.body.cancel()
    const greenCard = await startCards(base, green)
    await controller.rollback()
    assert.equal(await active(), blue)
    assert.equal(
        (
            await postCards(
                base,
                `/${greenCard.roundId}/observe`,
                { seq: 1, angleDeg: 0 },
                greenCard,
            )
        ).status,
        200,
    )
    assert.equal(
        (await postCards(base, `/${greenCard.roundId}/cancel`, {}, greenCard))
            .status,
        200,
    )
    const sockets = await Promise.all(
        scenarios.map((game) => connect(base, game.namespace)),
    )
    for (let index = 0; index < scenarios.length; index++) {
        const game = scenarios[index]
        const access = await ack(sockets[index], `${game.event}:create`, {
            ...game.command,
            nickname: 'Dani',
        })
        assert.equal(roomSlot(game.name, access.roomCode), 'blue')
    }
    assert.equal(await count('green'), 3)
    assert.equal(
        JSON.parse(await readFile(statePath, 'utf8')).slots.green,
        green,
    )
    console.log(
        'Bootstrap e promoção sob umask 077 com modo 0644. Cartas preservou rodadas na troca e na reversão, recusou origem e token inválidos e bloqueou a drenagem até a expiração. Bolinhas e Arranha-Teia passaram na troca, convites e reconexões. Ativos antigos e reversão verificados.',
    )
} finally {
    for (const socket of cleanup) socket.disconnect()
    router.closeAllConnections()
    await new Promise((resolve) => router.close(resolve))
}
