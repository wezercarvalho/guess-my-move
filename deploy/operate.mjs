import { execFileSync, spawnSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openController } from './slot-controller.mjs'
import { smoke } from './pilot-smoke.mjs'

const env = process.env
const statePath = env.GMM_STATE_FILE
const origin = env.GMM_ORIGIN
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
    !origin ||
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

async function start(slot, revision) {
    if (env.GMM_REQUIRE_CURRENT_MAIN === 'true') {
        const floor = Number(env.GMM_MIN_AVAILABLE_MB)
        if (!Number.isSafeInteger(floor) || floor < 640)
            throw new Error(
                'Configure a margem de memória aprovada para o piloto',
            )
        const memory = await readFile('/proc/meminfo', 'utf8')
        const available =
            Number(/^MemAvailable:\s+(\d+) kB$/m.exec(memory)?.[1]) / 1024
        if (!Number.isFinite(available) || available < floor)
            throw new Error(
                'Memória disponível insuficiente para iniciar o slot',
            )
    }
    compose(slot, revision, 'up', '-d', '--wait', '--wait-timeout', '60')
}
const stop = (slot) => compose(slot, 'unused', 'down', '--timeout', '15')
const verify = (slot, revision) => smoke({ url: url(slot), origin, revision })
const count = async (slot) => {
    const response = await fetch(`${url(slot)}/api/metrics`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) throw new Error('Sinal de drenagem indisponível')
    return (await response.json()).activeRooms
}

const [operation, revision] = process.argv.slice(2)
const controller = await openController({
    statePath,
    start,
    stop,
    verify,
    count,
    minRollbackMs: rollbackMs,
})
switch (operation) {
    case 'bootstrap': {
        if (!/^[0-9a-f]{40}$/.test(revision ?? ''))
            throw new Error('SHA inválido')
        const existing = await readFile(statePath, 'utf8').catch((error) => {
            if (error.code !== 'ENOENT') throw error
            return null
        })
        if (existing !== null)
            throw new Error('Já existe estado. Use deploy ou rollback.')
        await start('blue', revision)
        await verify('blue', revision)
        await writeFile(
            statePath,
            JSON.stringify({
                activeSlot: 'blue',
                slots: { blue: revision },
                switchedAt: Date.now(),
            }) + '\n',
            { flag: 'wx', mode: 0o644 },
        )
        break
    }
    case 'deploy': {
        if (env.GMM_REQUIRE_CURRENT_MAIN === 'true') {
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
            if (line.split(/\s+/)[0] !== revision) {
                process.exitCode = 76
                break
            }
        }
        if (!(await controller.deploy(revision))) process.exitCode = 75
        break
    }
    case 'rollback':
        await controller.rollback()
        break
    case 'drain':
        if (!(await controller.drain())) process.exitCode = 75
        break
    default:
        throw new Error('Use bootstrap, deploy, rollback ou drain')
}
