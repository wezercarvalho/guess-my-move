import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readRelease, routeRelease } from './release-router.mjs'

const blue = 'a'.repeat(40)
const green = 'b'.repeat(40)
const release = readRelease({ activeSlot: 'green', slots: { blue, green } })

test('separa criações, salas existentes e ativos da revisão em drenagem', () => {
    assert.equal(
        routeRelease('/socket.io/?transport=websocket', release),
        'green',
    )
    assert.equal(
        routeRelease('/socket.io/?transport=websocket&slot=blue', release),
        'blue',
    )
    assert.equal(
        routeRelease('/_releases/' + blue + '/assets/game.js', release),
        'blue',
    )
    assert.equal(routeRelease('/swing.html', release), 'green')
})

test('recusa destino ambíguo, slot encerrado e caminho de API interna', () => {
    const drained = readRelease({ activeSlot: 'green', slots: { green } })
    assert.equal(routeRelease('/socket.io/?slot=blue', drained), null)
    assert.equal(
        routeRelease('/socket.io/?slot=green&slot=blue', release),
        null,
    )
    assert.equal(routeRelease('/api/%6detrics', release), null)
    assert.equal(routeRelease('/%2fapi/metrics', release), null)
    assert.equal(routeRelease('/api/health', release), 'green')
    assert.equal(routeRelease('/api/contracts/multiplayer', release), 'green')
    assert.equal(routeRelease('/api/contracts/swing', release), 'green')
    assert.equal(routeRelease('/api/contracts/internal', release), null)
    assert.equal(routeRelease('/api/openapi.json', release), null)
    assert.equal(readRelease({ activeSlot: 'blue', slots: { green } }), null)
})

test('Cartas fixa o comando à revisão que iniciou a rodada', () => {
    const current = readRelease({ activeSlot: 'green', slots: { blue, green } })
    const observe =
        '/api/cards/rounds/123e4567-e89b-42d3-a456-426614174000/observe'
    assert.equal(routeRelease(observe, current, blue), 'blue')
    assert.equal(routeRelease(observe, current, green), 'green')
    assert.equal(routeRelease(observe, current), null)
    assert.equal(routeRelease(observe, current, 'f'.repeat(40)), null)
    assert.equal(routeRelease(observe, current, [blue, green]), null)
    assert.equal(routeRelease('/api/cards/rounds', current, blue), 'green')
    assert.equal(
        routeRelease(
            observe,
            readRelease({ activeSlot: 'green', slots: { green } }),
            blue,
        ),
        null,
    )
})
