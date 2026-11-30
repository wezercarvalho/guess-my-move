import { readFile } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const slots = ['blue', 'green']
const sha = /^[0-9a-f]{40}$/
const manifestPath = '/.well-known/guess-my-move-release'
const releaseHeader = 'x-gmm-release'
const cardsStart = /^\/api\/cards\/rounds\/?$/
const cardsCommand = /^\/api\/cards\/rounds\/[^/]+\/(?:observe|cancel)\/?$/

export function readRelease(value) {
    if (!slots.includes(value?.activeSlot) || !value.slots) return null
    const revisions = Object.fromEntries(
        slots
            .filter((slot) => sha.test(value.slots[slot] ?? ''))
            .map((slot) => [slot, value.slots[slot]]),
    )
    if (
        !revisions[value.activeSlot] ||
        (revisions.blue && revisions.blue === revisions.green)
    )
        return null
    return { activeSlot: value.activeSlot, slots: revisions }
}

function target(path) {
    try {
        if (typeof path !== 'string' || !/^\/(?!\/)/.test(path)) return null
        const url = new URL(path, 'http://edge.internal')
        const pathname = decodeURIComponent(url.pathname)
        if (
            url.origin !== 'http://edge.internal' ||
            pathname.includes('//') ||
            /[\\%\u0000-\u0020]/.test(pathname)
        )
            return null
        return { pathname, query: url.searchParams }
    } catch {
        return null
    }
}

export function routeRelease(path, release, cardRevision) {
    const parsed = target(path)
    if (!parsed || !release) return null
    const { pathname, query } = parsed
    if (pathname === '/socket.io/') {
        const hints = query.getAll('slot')
        if (hints.length === 0) return release.activeSlot
        if (
            hints.length === 1 &&
            slots.includes(hints[0]) &&
            release.slots[hints[0]]
        )
            return hints[0]
        return null
    }
    if (pathname.startsWith('/_releases/')) {
        const revision = pathname.split('/')[2]
        return slots.find((slot) => release.slots[slot] === revision) ?? null
    }
    if (cardsCommand.test(pathname)) {
        if (typeof cardRevision !== 'string' || !sha.test(cardRevision))
            return null
        return (
            slots.find((slot) => release.slots[slot] === cardRevision) ?? null
        )
    }
    if (pathname === '/api' || pathname.startsWith('/api/')) {
        if (
            !/^\/api\/(?:health$|capabilities$|contracts\/(?:multiplayer|swing)$|cards\/rounds(?:\/|$))/.test(
                pathname,
            )
        )
            return null
    }
    return release.activeSlot
}

const hopHeaders = new Set([
    'connection',
    'keep-alive',
    'proxy-authenticate',
    'proxy-authorization',
    'te',
    'trailer',
    'transfer-encoding',
    'upgrade',
])

function headersFor(req, trustedPeer, upgrade) {
    const headers = { ...req.headers }
    const dynamic = String(headers.connection ?? '')
        .toLowerCase()
        .split(/\s*,\s*/)
    for (const name of [...hopHeaders, ...dynamic]) delete headers[name]
    const peer = req.socket.remoteAddress
    const forwarded =
        peer === trustedPeer ? req.headers['x-forwarded-for'] : null
    headers['x-forwarded-for'] = [forwarded, peer].filter(Boolean).join(', ')
    delete headers[releaseHeader]
    delete headers.forwarded
    delete headers['x-forwarded-proto']
    if (upgrade) {
        headers.connection = 'Upgrade'
        headers.upgrade = 'websocket'
    }
    return headers
}

export function createReleaseRouter({ stateFile, upstreams, trustedPeer }) {
    async function release() {
        try {
            return readRelease(JSON.parse(await readFile(stateFile, 'utf8')))
        } catch {
            return null
        }
    }

    const router = createServer(async (req, res) => {
        const state = await release()
        if (
            req.url === manifestPath &&
            (req.method === 'GET' || req.method === 'HEAD')
        ) {
            if (!state)
                return res.writeHead(503, { 'Cache-Control': 'no-store' }).end()
            return res
                .writeHead(200, {
                    'Content-Type': 'application/json',
                    'Cache-Control': 'no-store',
                })
                .end(
                    JSON.stringify({ revision: state.slots[state.activeSlot] }),
                )
        }
        if (!state) return res.writeHead(503).end()
        const slot = routeRelease(req.url, state, req.headers[releaseHeader])
        if (!slot) return res.writeHead(404).end()
        const upstream = request(
            upstreams[slot],
            {
                path: req.url,
                method: req.method,
                headers: headersFor(req, trustedPeer, false),
                timeout: 10_000,
            },
            (reply) => {
                const headers = Object.fromEntries(
                    Object.entries(reply.headers).filter(
                        ([name]) => !hopHeaders.has(name),
                    ),
                )
                const path = target(req.url)?.pathname
                delete headers[releaseHeader]
                if (
                    req.method === 'POST' &&
                    reply.statusCode === 201 &&
                    path &&
                    cardsStart.test(path)
                )
                    headers[releaseHeader] = state.slots[slot]
                if (!path?.startsWith('/_releases/'))
                    headers['cache-control'] = 'no-store'
                res.writeHead(reply.statusCode ?? 502, headers)
                reply.pipe(res)
            },
        )
        upstream.on('timeout', () => upstream.destroy())
        upstream.on('error', () => {
            if (res.headersSent) res.destroy()
            else res.writeHead(502).end()
        })
        res.on('close', () => upstream.destroy())
        req.pipe(upstream)
    })

    router.on('upgrade', async (req, client, head) => {
        client.on('error', () => client.destroy())
        const state = await release()
        const slot = routeRelease(req.url, state)
        if (
            !slot ||
            target(req.url)?.pathname !== '/socket.io/' ||
            req.headers.upgrade?.toLowerCase() !== 'websocket'
        ) {
            client.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n')
            return
        }
        const upstream = request(upstreams[slot], {
            path: req.url,
            method: req.method,
            headers: headersFor(req, trustedPeer, true),
            timeout: 10_000,
        })
        client.once('close', () => upstream.destroy())
        upstream.on('timeout', () => upstream.destroy())
        upstream.on('error', () => client.destroy())
        upstream.on('response', (res) => {
            client.end(
                `HTTP/1.1 ${res.statusCode ?? 502} Rejected\r\nConnection: close\r\n\r\n`,
            )
            res.resume()
        })
        upstream.on('upgrade', (res, socket, upstreamHead) => {
            socket.setTimeout(0)
            socket.once('error', () => client.destroy())
            client.once('close', () => socket.destroy())
            socket.once('close', () => client.destroy())
            const lines = ['HTTP/1.1 101 Switching Protocols']
            for (let index = 0; index < res.rawHeaders.length; index += 2)
                lines.push(
                    `${res.rawHeaders[index]}: ${res.rawHeaders[index + 1]}`,
                )
            client.write(lines.join('\r\n') + '\r\n\r\n')
            if (upstreamHead.length) client.write(upstreamHead)
            if (head.length) socket.write(head)
            client.pipe(socket).pipe(client)
        })
        upstream.end()
    })
    return router
}

if (
    process.argv[1] &&
    fileURLToPath(import.meta.url) === resolve(process.argv[1])
) {
    const {
        GMM_STATE_FILE,
        GMM_BLUE_URL,
        GMM_GREEN_URL,
        GMM_ROUTER_HOST,
        GMM_ROUTER_PORT,
        GMM_TRAEFIK_IP,
    } = process.env
    if (!GMM_STATE_FILE || !GMM_BLUE_URL || !GMM_GREEN_URL)
        throw new Error('Configure o estado e os dois upstreams')
    const upstreams = {
        blue: new URL(GMM_BLUE_URL),
        green: new URL(GMM_GREEN_URL),
    }
    if (
        Object.values(upstreams).some(
            (url) => url.protocol !== 'http:' || url.username || url.password,
        )
    )
        throw new Error('Use upstreams HTTP privados, sem credenciais na URL')
    createReleaseRouter({
        stateFile: GMM_STATE_FILE,
        upstreams,
        trustedPeer: GMM_TRAEFIK_IP,
    }).listen(
        Number(GMM_ROUTER_PORT ?? '18080'),
        GMM_ROUTER_HOST ?? '127.0.0.1',
    )
}
