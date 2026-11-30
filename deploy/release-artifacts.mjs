import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const page = 'third-party.html'
const manifestFile = 'release-artifacts.json'
const webroot = '/usr/share/nginx/html'
const protocolLabel = 'org.intersectlogic.guess-my-move.publication-protocol'
const revisionPattern = /^[a-f0-9]{40}$/
const digestPattern = /^[a-f0-9]{64}$/
const pathPattern = /^[\w.-]+(?:\/[\w.-]+)*$/
const required = [
    'index.html',
    page,
    'licenses/index.json',
    'licenses/PROJECT-MIT.txt',
    'licenses/mediapipe-1.1.1-LICENSE.txt',
    'swing/LICENSE.txt',
]

const digest = (content) => createHash('sha256').update(content).digest('hex')
const localPath = (path) =>
    pathPattern.test(path) &&
    !path.split('/').some((part) => part === '.' || part === '..')

export async function buildReleaseManifest(directory, revision) {
    if (!revisionPattern.test(revision))
        throw new Error('SHA de release inválido')
    const html = await readFile(join(directory, page), 'utf8')
    const references = [...html.matchAll(/\b(?:href|src|srcset)="([^"]+)"/g)]
        .map((match) => match[1].replace(/^\.\//, ''))
        .filter(localPath)
    if (!references.some((path) => path.endsWith('.css')))
        throw new Error('Página de avisos sem CSS local')
    const licenses = await readdir(join(directory, 'licenses'), {
        recursive: true,
        withFileTypes: true,
    })
    const notices = licenses
        .filter((entry) => entry.isFile())
        .map((entry) =>
            join(entry.parentPath, entry.name).slice(directory.length + 1),
        )
    const paths = [...new Set([...required, ...references, ...notices])].sort()
    const files = Object.fromEntries(
        await Promise.all(
            paths.map(async (path) => [
                path,
                digest(await readFile(join(directory, path))),
            ]),
        ),
    )
    await writeFile(
        join(directory, manifestFile),
        JSON.stringify({ revision, files }) + '\n',
    )
}

async function get(url, path) {
    const response = await fetch(new URL(path, url), {
        redirect: 'error',
        headers: { 'Cache-Control': 'no-cache' },
        signal: AbortSignal.timeout(5000),
    })
    if (!response.ok)
        throw new Error(`Arquivo HTTP ${response.status}: ${path}`)
    return response
}

export async function readReleaseManifest(url, revision) {
    const response = await get(url, `/_releases/${revision}/${manifestFile}`)
    const manifest = await response.json()
    const files = manifest?.files
    if (
        !revisionPattern.test(revision) ||
        manifest?.revision !== revision ||
        !files ||
        !required.every((path) => Object.hasOwn(files, path)) ||
        !Object.keys(files).some((path) => path.endsWith('.css')) ||
        Object.entries(files).some(
            ([path, hash]) => !localPath(path) || !digestPattern.test(hash),
        )
    )
        throw new Error('Manifesto de arquivos da revisão inválido')
    return manifest
}

export async function verifyArtifacts(url, { revision, files }) {
    const prefix = `/_releases/${revision}/`
    await Promise.all(
        Object.entries(files).map(async ([path, expected]) => {
            for (const location of [
                path === 'index.html' ? '/' : `/${path}`,
                prefix + path,
            ]) {
                const response = await get(url, location)
                if (
                    path.endsWith('.css') &&
                    !/^text\/css(?:;|$)/i.test(
                        response.headers.get('content-type') ?? '',
                    )
                )
                    throw new Error(`Tipo HTTP inválido: ${location}`)
                if (
                    digest(Buffer.from(await response.arrayBuffer())) !==
                    expected
                )
                    throw new Error(
                        `Arquivo diverge do build da revisão: ${location}`,
                    )
            }
        }),
    )
}

export async function verifyPublicRelease(url, manifest) {
    const active = await get(url, '/.well-known/guess-my-move-release')
    if ((await active.json()).revision !== manifest.revision)
        throw new Error('Revisão pública divergente da candidata')
    await verifyArtifacts(url, manifest)
}

export function assertPublicationCompose(compose) {
    const frontend = compose.services?.frontend
    if (frontend?.labels?.[protocolLabel] !== '1')
        throw new Error('Instale o Compose versionado do piloto')
    if (
        frontend.volumes?.some(
            ({ target }) =>
                target === '/' ||
                webroot === target ||
                webroot.startsWith(target + '/') ||
                target?.startsWith(webroot + '/'),
        )
    )
        throw new Error('O Compose do piloto deve servir o webroot da imagem')
}

if (
    process.argv[1] &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
    await buildReleaseManifest(resolve(process.argv[2]), process.argv[3])
