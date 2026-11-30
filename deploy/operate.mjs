import { execFileSync, spawnSync } from 'node:child_process'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openController } from './slot-controller.mjs'
import { smoke } from './pilot-smoke.mjs'
import {
    assertPublicationCompose,
    readReleaseManifest,
    verifyArtifacts,
    verifyPublicRelease,
} from './release-artifacts.mjs'

const env = process.env
const statePath = env.GMM_STATE_FILE
const origin = env.GMM_ORIGIN
const production = env.GMM_REQUIRE_CURRENT_MAIN === 'true'
const composeFile =
    env.GMM_COMPOSE_FILE ??
    fileURLToPath(new URL('compose.isolated.yaml', import.meta.url))
const slots = {
    blue: Number(env.GMM_BLUE_PORT ?? 18081),
    green: Number(env.GMM_GREEN_PORT ?? 18082),
}
const token = env.GMM_METRICS_TOKEN
const rollbackMs = Number(env.GMM_ROLLBACK_MS ?? 300_000)
const prefix = env.GMM_PROJECT_PREFIX ?? 'guess-my-move-blue-green'
if (
    !statePath?.startsWith('/') ||
    basename(statePath) !== 'state.json' ||
    dirname(statePath) === '/' ||
    !origin ||
    (production &&
        (!/^https:\/\/[^/?#@]+$/.test(origin) ||
            !env.GMM_COMPOSE_FILE?.startsWith('/'))) ||
    !token ||
    token.length < 32 ||
    !/^[a-z0-9][a-z0-9-]+$/.test(prefix) ||
    !Number.isSafeInteger(rollbackMs) ||
    rollbackMs < 0 ||
    new Set(Object.values(slots)).size !== 2 ||
    Object.values(slots).some(
        (port) => !Number.isInteger(port) || port < 1024 || port > 65_535,
    )
)
    throw new Error('Configuração de operação inválida')

const url = (slot) => `http://127.0.0.1:${slots[slot]}`
const config = (slot, revision) => ({
    ...env,
    GMM_PORT: String(slots[slot]),
    GMM_SLOT: slot,
    GMM_REVISION: revision,
    GMM_STATE_DIRECTORY: dirname(statePath),
})

function compose(slot, revision, ...args) {
    const result = spawnSync(
        'docker',
        ['compose', '-p', `${prefix}-${slot}`, '-f', composeFile, ...args],
        {
            env: config(slot, revision),
            stdio: 'inherit',
        },
    )
    if (result.status !== 0) throw new Error(`Compose falhou no slot ${slot}`)
}

function verifyCompose(slot, revision) {
    const normalized = spawnSync(
        'docker',
        [
            'compose',
            '-p',
            `${prefix}-${slot}`,
            '-f',
            composeFile,
            'config',
            '--format',
            'json',
        ],
        { env: config(slot, revision), encoding: 'utf8', timeout: 15_000 },
    )
    if (normalized.status !== 0)
        throw new Error('Não foi possível validar o Compose do piloto')
    assertPublicationCompose(JSON.parse(normalized.stdout))
}

async function verifyAttestedImages(revision) {
    const [verifiedRevision, frontend, server] = (
        await readFile(env.GMM_ATTESTED_IMAGES, 'utf8')
    )
        .trim()
        .split('\n')
    if (verifiedRevision !== revision)
        throw new Error('A revisão ainda precisa de imagens atestadas')
    for (const [target, expected] of Object.entries({ frontend, server })) {
        const id = execFileSync(
            'docker',
            [
                'image',
                'inspect',
                '--format',
                '{{.Id}}',
                `intersectlogic/guess-my-move-${target}:${revision}`,
            ],
            { encoding: 'utf8', timeout: 15_000 },
        ).trim()
        if (!/^sha256:[0-9a-f]{64}$/.test(expected ?? '') || id !== expected)
            throw new Error(`Imagem atestada divergente: ${target}`)
    }
}

async function start(slot, revision) {
    if (env.GMM_ATTESTED_IMAGES) await verifyAttestedImages(revision)
    if (production) {
        verifyCompose(slot, revision)
        const floor = Number(env.GMM_MIN_AVAILABLE_MB)
        if (!Number.isSafeInteger(floor) || floor < 640)
            throw new Error(
                'Configure a margem de memória aprovada para o piloto',
            )
        const memory = await readFile('/proc/meminfo', 'utf8')
        const available =
            Number(/^MemAvailable:\s+(\d+) kB$/m.exec(memory)?.[1]) / 1024
        if (!Number.isFinite(available) || available < floor)
            throw Object.assign(
                new Error(
                    'Memória disponível insuficiente para iniciar o slot',
                ),
                { retryRelease: true },
            )
    }
    compose(slot, revision, 'up', '-d', '--wait', '--wait-timeout', '60')
}
const stop = (slot) => compose(slot, 'unused', 'down', '--timeout', '15')
async function verify(slot, revision) {
    await smoke({ url: url(slot), origin, revision })
    if (production)
        await verifyArtifacts(
            url(slot),
            await readReleaseManifest(url(slot), revision),
        )
}
const count = async (slot) => {
    const response = await fetch(`${url(slot)}/api/metrics`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) throw new Error('Sinal de drenagem indisponível')
    const { activeRooms, activeCardRounds } = await response.json()
    if (
        ![activeRooms, activeCardRounds].every(
            (count) => Number.isSafeInteger(count) && count >= 0,
        )
    )
        throw new Error('Contagem de salas ou rodadas indisponível')
    return activeRooms + activeCardRounds
}

const [operation, revision] = process.argv.slice(2)
const controller = await openController({
    statePath,
    start,
    stop,
    verify,
    verifyRollback: (slot, revision) =>
        smoke({ url: url(slot), origin, revision }),
    verifyPublic: production
        ? async (slot, revision) =>
              verifyPublicRelease(
                  origin,
                  await readReleaseManifest(url(slot), revision),
              )
        : undefined,
    count,
    minRollbackMs: rollbackMs,
})
const queueFile = statePath + '.pending'

async function readOptional(path) {
    try {
        return await readFile(path, 'utf8')
    } catch (error) {
        if (error.code !== 'ENOENT') throw error
        return null
    }
}

function isCurrent(revision) {
    if (env.GMM_REQUIRE_CURRENT_MAIN !== 'true') return true
    const line = execFileSync(
        'git',
        [
            'ls-remote',
            '--exit-code',
            'https://github.com/wezercarvalho/guess-my-move.git',
            'refs/heads/main',
        ],
        { encoding: 'utf8', timeout: 15_000 },
    )
    return line.split(/\s+/)[0] === revision
}

async function deployRevision(sha) {
    if (!/^[0-9a-f]{40}$/.test(sha ?? '')) throw new Error('SHA inválido')
    if (!isCurrent(sha)) {
        if ((await readOptional(queueFile))?.trim() === sha)
            await rm(queueFile, { force: true })
        return 76
    }
    // A trava externa serializa a fila com promoção, reversão e drenagem.
    await writeFile(queueFile + '.new', sha + '\n', { mode: 0o600 })
    await rename(queueFile + '.new', queueFile)
    try {
        if (!(await controller.deploy(sha))) return 75
    } catch (error) {
        if (error.retryRelease) return 75
        await rm(queueFile, { force: true })
        throw error
    }
    await rm(queueFile, { force: true })
    return 0
}

switch (operation) {
    case 'bootstrap':
        if (env.GMM_ATTESTED_IMAGES && !isCurrent(revision)) {
            process.exitCode = 76
            break
        }
        await controller.bootstrap(revision, {
            admissionsPaused: Boolean(env.GMM_ATTESTED_IMAGES),
        })
        break
    case 'check-config':
        verifyCompose('blue', revision)
        break
    case 'deploy':
        process.exitCode = await deployRevision(revision)
        break
    case 'rollback':
        await controller.rollback()
        break
    case 'pause-admissions':
        await controller.setAdmissionsPaused(true)
        break
    case 'resume-admissions':
        await controller.setAdmissionsPaused(false)
        break
    case 'status':
        console.log(JSON.stringify(await controller.status()))
        break
    case 'drain': {
        const pending = await readOptional(queueFile)
        if (pending) process.exitCode = await deployRevision(pending.trim())
        else if (!(await controller.drain())) process.exitCode = 75
        break
    }
    default:
        throw new Error('Operação de deploy inválida')
}
