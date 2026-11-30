import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
    assertPublicationCompose,
    buildReleaseManifest,
    readReleaseManifest,
    verifyArtifacts,
    verifyPublicRelease,
} from './release-artifacts.mjs'

const revision = 'a'.repeat(40)
const previous = 'b'.repeat(40)

test('verifica os arquivos da imagem na origem e nas URLs públicas', async (t) => {
    const directory = await mkdtemp(join(tmpdir(), 'gmm-artifacts-'))
    t.after(() => rm(directory, { recursive: true, force: true }))
    for (const path of ['assets', 'licenses', 'swing'])
        await mkdir(join(directory, path))

    const files = {
        'index.html': '<title>Guess My Move</title>',
        'third-party.html':
            '<link rel="stylesheet" href="./assets/notices.css"><a href="licenses/index.json">Licenças</a>',
        'assets/notices.css': 'body { color: white; }',
        'licenses/index.json': '[]',
        'licenses/PROJECT-MIT.txt': 'MIT',
        'licenses/mediapipe-1.1.1-LICENSE.txt': 'Apache-2.0',
        'licenses/extra.txt': 'Aviso de uma dependência',
        'swing/LICENSE.txt': 'ODbL',
    }
    for (const [path, content] of Object.entries(files))
        await writeFile(join(directory, path), content)
    await buildReleaseManifest(directory, revision)
    let active = revision
    const overrides = new Map()
    const prefix = `/_releases/${revision}/`
    const server = createServer(async (req, res) => {
        if (req.url === '/.well-known/guess-my-move-release') {
            res.end(JSON.stringify({ revision: active }))
            return
        }
        if (overrides.has(req.url)) {
            const value = overrides.get(req.url)
            if (value === null) res.writeHead(404)
            res.end(value ?? '')
            return
        }
        const path = req.url.startsWith(prefix)
            ? req.url.slice(prefix.length)
            : req.url.slice(1)
        try {
            const body = await readFile(join(directory, path || 'index.html'))
            if (path.endsWith('.css')) res.setHeader('content-type', 'text/css')
            res.end(body)
        } catch {
            res.writeHead(404).end()
        }
    })
    server.listen(0, '127.0.0.1')
    t.after(() => server.close())
    await once(server, 'listening')
    const url = `http://127.0.0.1:${server.address().port}`
    const manifest = await readReleaseManifest(url, revision)
    await verifyArtifacts(url, manifest)
    await verifyPublicRelease(url, manifest)

    overrides.set('/third-party.html', '<h1>HTML legado sem tema</h1>')
    await assert.rejects(verifyArtifacts(url, manifest), /third-party\.html/)
    overrides.clear()

    overrides.set(prefix + 'assets/notices.css', null)
    await assert.rejects(verifyPublicRelease(url, manifest), /notices\.css/)
    overrides.clear()

    overrides.set('/licenses/extra.txt', 'Arquivo antigo')
    await assert.rejects(
        verifyPublicRelease(url, manifest),
        /licenses\/extra\.txt/,
    )
    overrides.clear()

    active = previous
    await assert.rejects(
        verifyPublicRelease(url, manifest),
        /Revisão pública divergente/,
    )
})

test('recusa sobreposição do webroot no frontend', () => {
    const labels = {
        'org.intersectlogic.guess-my-move.publication-protocol': '1',
    }
    assert.throws(
        () => assertPublicationCompose({ services: { frontend: {} } }),
        /Compose versionado/,
    )
    assert.doesNotThrow(() =>
        assertPublicationCompose({ services: { frontend: { labels } } }),
    )
    assert.throws(
        () =>
            assertPublicationCompose({
                services: {
                    frontend: {
                        labels,
                        volumes: [{ target: '/usr/share/nginx/html/licenses' }],
                    },
                },
            }),
        /webroot/,
    )
})
