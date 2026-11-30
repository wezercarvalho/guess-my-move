import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const revision = 'd'.repeat(40)
const imageId = 'sha256:' + 'a'.repeat(64)

async function importArchive(
    t,
    { failVerification, stale, badLabels, wrongRepository } = {},
) {
    const directory = await mkdtemp(join(tmpdir(), 'gmm-import-'))
    t.after(() => rm(directory, { recursive: true, force: true }))
    const calls = join(directory, 'calls')
    const receipt = join(directory, 'images')
    await writeFile(calls, '')
    for (const [file, script] of Object.entries({
        git: 'printf "%s\trefs/heads/main\n" "$MAIN_REVISION"',
        gh: `printf 'verify %s\\n' "$*" >> "$CALLS"
          test "$(cat "$3")" = 'fixture archive' && test "$(cat "$5")" = provenance || exit 2
          printf '%s\\n' "$REPOSITORY_ID"
          exit "$VERIFIER_STATUS"`,
        docker: `printf 'docker %s %s\\n' "$1" "$2" >> "$CALLS"
          if [ "$2" = inspect ]; then printf '%s %s\\n' "$IMAGE_ID" "$LABEL"; fi`,
    })) {
        await writeFile(join(directory, file), '#!/bin/sh\n' + script + '\n', {
            mode: 0o700,
        })
    }
    const result = spawnSync(
        'bash',
        [resolve('deploy/import-attested.sh'), revision, receipt],
        {
            input: '10\nprovenancefixture archive',
            encoding: 'utf8',
            env: {
                ...process.env,
                PATH: directory + ':' + process.env.PATH,
                CALLS: calls,
                MAIN_REVISION: stale ? 'c'.repeat(40) : revision,
                LABEL: badLabels ? 'c'.repeat(40) : revision,
                IMAGE_ID: imageId,
                VERIFIER_STATUS: failVerification ? '1' : '0',
                REPOSITORY_ID: wrongRepository ? '123' : '1426760894',
            },
        },
    )
    const files = await readdir(directory)
    assert(!files.some((name) => name.startsWith('bundle.')))
    return {
        ...result,
        calls: (await readFile(calls, 'utf8'))
            .trim()
            .split('\n')
            .filter(Boolean),
        receipt: files.includes('images')
            ? await readFile(receipt, 'utf8')
            : null,
    }
}

test('exige atestação da main no workflow autorizado antes de importar', async (t) => {
    const result = await importArchive(t)
    assert.equal(result.status, 0, result.stderr)
    assert.match(
        result.calls[0],
        /verify .* --bundle .* --repo wezercarvalho\/guess-my-move/,
    )
    assert.match(
        result.calls[0],
        /--signer-workflow wezercarvalho\/guess-my-move\/\.github\/workflows\/pilot-images\.yml/,
    )
    assert.ok(
        result.calls[0].includes(
            `--source-ref refs/heads/main --source-digest ${revision} --deny-self-hosted-runners`,
        ),
    )
    assert.deepEqual(result.calls.slice(1), [
        'docker image load',
        'docker image inspect',
        'docker image inspect',
    ])
    assert.equal(result.receipt, `${revision}\n${imageId}\n${imageId}\n`)
})

test('falha de atestação impede qualquer comando Docker', async (t) => {
    const result = await importArchive(t, { failVerification: true })
    assert.equal(result.status, 1)
    assert.equal(result.calls.length, 1)
    assert.equal(result.receipt, null)
    const wrongRepository = await importArchive(t, { wrongRepository: true })
    assert.equal(wrongRepository.status, 1)
    assert.equal(wrongRepository.calls.length, 1)
    assert.equal(wrongRepository.receipt, null)
})

test('uma revisão antiga ou com metadados divergentes não recebe comprovante', async (t) => {
    const stale = await importArchive(t, { stale: true })
    assert.equal(stale.status, 76)
    assert.deepEqual(stale.calls, [])
    const badLabels = await importArchive(t, { badLabels: true })
    assert.equal(badLabels.status, 1)
    assert.equal(badLabels.receipt, null)
})
