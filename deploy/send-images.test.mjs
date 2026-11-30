import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const revision = 'd'.repeat(40)
const script = resolve('deploy/send-images.sh')

async function runDelivery(
    t,
    { statuses = '', legacy = false, attested = false, stage = false } = {},
) {
    const directory = await mkdtemp(resolve('.pilot-send-test-'))
    t.after(() => rm(directory, { recursive: true, force: true }))
    const calls = join(directory, 'calls')
    const archive = join(directory, 'images.tar.gz')
    const bundle = join(directory, 'provenance.json')
    if (attested) {
        await writeFile(archive, 'attested archive')
        await writeFile(bundle, 'provenance')
    }
    await writeFile(
        join(directory, 'docker'),
        '#!/bin/sh\nprintf image-data\n',
        { mode: 0o700 },
    )
    await writeFile(join(directory, 'sleep'), '#!/bin/sh\nexit 0\n', {
        mode: 0o700,
    })
    await writeFile(
        join(directory, 'ssh'),
        `#!/bin/sh
for argument; do command=$argument; done
printf '%s\n' "$command" >> "$PILOT_CALLS"
case "$command" in
    check-verified*|check-attested*) exit "$PILOT_LEGACY";;
    upload-attested*)
        IFS= read -r bytes
        test "$bytes" = 10 && test "$(cat)" = 'provenanceattested archive'
        ;;
    upload*) cat >/dev/null;;
    promote-verified*)
        number=$(grep -c '^promote-verified' "$PILOT_CALLS")
        status=$(printf '%s\n' "$PILOT_STATUSES" | cut -d, -f"$number")
        test -n "$status" || status=75
        exit "$status"
        ;;
    *) exit 64;;
esac
`,
        { mode: 0o700 },
    )
    const args = attested ? [archive, bundle, stage ? 'stage' : 'publish'] : []
    const result = spawnSync('bash', [script, revision, ...args], {
        env: {
            ...process.env,
            PATH: directory + ':' + process.env.PATH,
            GMM_DEPLOY_HOST: 'example.invalid',
            GMM_DEPLOY_USER: 'operator',
            GMM_DEPLOY_KEY: 'test',
            GMM_DEPLOY_KNOWN_HOSTS: 'test',
            PILOT_CALLS: calls,
            PILOT_LEGACY: legacy ? '64' : '0',
            PILOT_STATUSES: statuses,
        },
        encoding: 'utf8',
        timeout: 10_000,
    })
    return {
        ...result,
        calls: (await readFile(calls, 'utf8')).trim().split('\n'),
    }
}

test('receptor antigo é recusado antes da transferência', async (t) => {
    const delivery = await runDelivery(t, { legacy: true })
    assert.equal(delivery.status, 64)
    assert.deepEqual(delivery.calls, [`check-verified ${revision}`])
})

test('só confirma a publicação depois de a revisão sair da fila', async (t) => {
    const delivery = await runDelivery(t, { statuses: '75,0' })
    assert.equal(delivery.status, 0, delivery.stderr)
    assert.deepEqual(delivery.calls, [
        `check-verified ${revision}`,
        `upload ${revision}`,
        `promote-verified ${revision}`,
        `promote-verified ${revision}`,
    ])
})

test('substituição ou prazo excedido não sinalizam publicação', async (t) => {
    const superseded = await runDelivery(t, { statuses: '76' })
    assert.equal(superseded.status, 76)
    const queued = await runDelivery(t)
    assert.equal(queued.status, 75)
    assert.equal(queued.calls.length, 32)
})

test('preparação inicial transfere exatamente o arquivo atestado e não promove', async (t) => {
    const delivery = await runDelivery(t, { attested: true, stage: true })
    assert.equal(delivery.status, 0, delivery.stderr)
    assert.deepEqual(delivery.calls, [
        `check-attested ${revision}`,
        `upload-attested ${revision}`,
    ])
})
