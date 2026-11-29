import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { request } from 'node:http'

async function socketHandshake(url, origin, namespace) {
    const handshake = new URL('/socket.io/?EIO=4&transport=websocket', url)
    await new Promise((resolve, reject) => {
        const key = randomBytes(16).toString('base64')
        const req = request(handshake, {
            headers: {
                Origin: origin,
                Connection: 'Upgrade',
                Upgrade: 'websocket',
                'Sec-WebSocket-Version': '13',
                'Sec-WebSocket-Key': key,
            },
        })
        const timer = setTimeout(
            () => req.destroy(new Error('Socket.IO sem resposta')),
            5000,
        )
        req.on('error', (error) => {
            clearTimeout(timer)
            reject(error)
        })
        req.on('response', (res) => {
            clearTimeout(timer)
            res.resume()
            reject(new Error(`Handshake retornou ${res.statusCode}`))
        })
        req.on('upgrade', (res, socket, head) => {
            const connect = Buffer.from(namespace ? `40${namespace},` : '40')
            const mask = randomBytes(4)
            const masked = Buffer.from(
                connect.map((byte, index) => byte ^ mask[index % mask.length]),
            )
            socket.write(
                Buffer.concat([
                    Buffer.from([0x81, 0x80 | connect.length]),
                    mask,
                    masked,
                ]),
            )

            clearTimeout(timer)
            const responseTimer = setTimeout(
                () => socket.destroy(new Error('Namespace sem resposta')),
                5000,
            )
            function close(error) {
                clearTimeout(responseTimer)
                socket.destroy()
                if (error) reject(error)
                else resolve()
            }
            socket.on('error', close)
            socket.on('end', () =>
                close(new Error('Conexão encerrou antes do ACK')),
            )
            const ack = Buffer.from(namespace ? `40${namespace},` : '40{')
            let received = head
            socket.on('data', (packets) => {
                received = Buffer.concat([received, packets])
                if (received.includes(ack)) close()
                else if (received.length > 4096)
                    close(new Error('ACK Socket.IO inválido'))
            })
        })
        req.end()
    })
}

export async function smoke({ url, origin, revision }) {
    const get = (path, method = 'GET') =>
        fetch(new URL(path, url), {
            method,
            headers: { Origin: origin },
            signal: AbortSignal.timeout(5000),
        })
    for (const page of [
        '/',
        '/cards.html',
        '/guitar.html',
        '/marbles.html',
        '/swing.html',
    ]) {
        const html = await get(page)
        assert.equal(html.status, 200, page)
        assert.match(html.headers.get('content-type') ?? '', /text\/html/)
        const entry = (await html.text()).match(
            /<script\b[^>]*\bsrc="([^"]+\.js)"/,
        )?.[1]
        assert(
            entry?.startsWith(`/_releases/${revision}/`),
            `Bundle incompatível em ${page}`,
        )
        const asset = await get(entry, 'HEAD')
        assert.equal(asset.status, 200, entry)
        assert.match(asset.headers.get('content-type') ?? '', /javascript/)
    }
    for (const path of [
        'mediapipe/hand_landmarker.task',
        'swing/paulista.json',
    ]) {
        const asset = await get(`/_releases/${revision}/${path}`, 'HEAD')
        assert.equal(asset.status, 200, path)
        assert(Number(asset.headers.get('content-length')) > 0, path)
    }
    const health = await get('/api/health')
    assert.equal(health.status, 200)
    assert.deepEqual(await health.json(), { status: 'ok' })
    assert.equal(health.headers.get('access-control-allow-origin'), origin)
    await Promise.all([
        socketHandshake(url, origin, ''),
        socketHandshake(url, origin, '/swing'),
    ])
}
