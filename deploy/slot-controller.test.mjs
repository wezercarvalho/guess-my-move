import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { openController } from './slot-controller.mjs'

const old = 'a'.repeat(40)
const candidate = 'b'.repeat(40)
const later = 'c'.repeat(40)

test('falha no pré-teste, espera do próximo deploy, reversão e drenagem', async (t) => {
    const directory = await mkdtemp(join(tmpdir(), 'gmm-release-'))
    t.after(() => rm(directory, { recursive: true, force: true }))
    const statePath = join(directory, 'state.json')
    await writeFile(
        statePath,
        JSON.stringify({
            activeSlot: 'blue',
            slots: { blue: old },
            switchedAt: 1,
        }),
    )
    const state = async () => JSON.parse(await readFile(statePath, 'utf8'))
    const started = []
    const stopped = []
    let broken = true
    let rooms = 1
    const controller = await openController({
        statePath,
        start: async (slot, sha) => started.push([slot, sha]),
        stop: async (slot) => stopped.push(slot),
        verify: async () => {
            if (broken) throw Error('candidata quebrada')
        },
        count: async () => rooms,
        log: () => {},
        minRollbackMs: 0,
    })
    await assert.rejects(controller.deploy(candidate), /candidata quebrada/)
    assert.equal((await state()).activeSlot, 'blue')
    assert.deepEqual(stopped, ['green'])
    broken = false
    assert.equal(await controller.deploy(candidate), true)
    assert.equal((await state()).activeSlot, 'green')
    assert.equal(await controller.deploy(later), false)
    assert.equal(started.length, 2)
    await controller.rollback()
    assert.equal((await state()).activeSlot, 'blue')
    assert.equal(started.length, 2)
    assert.equal(await controller.drain(), false)
    rooms = 0
    assert.equal(await controller.drain(), true)
    assert.deepEqual((await state()).slots, { blue: old })
    assert.deepEqual(stopped, ['green', 'green'])
})

test('bootstrap e promoção sob umask 077 publica estado legível pelo UID do servidor', async (t) => {
    const directory = await mkdtemp(join(tmpdir(), 'gmm-mode-'))
    t.after(() => rm(directory, { recursive: true, force: true }))
    const statePath = join(directory, 'state.json')
    const controller = await openController({
        statePath,
        start: async () => {},
        verify: async () => {},
        count: async () => 0,
        stop: async () => {},
    })
    const previous = process.umask(0o077)
    try {
        await controller.bootstrap(old)
        assert.equal((await stat(statePath)).mode & 0o777, 0o644)
        await assert.rejects(
            controller.bootstrap(candidate),
            /Já existe estado/,
        )
        assert.equal(
            JSON.parse(await readFile(statePath, 'utf8')).activeSlot,
            'blue',
        )
        assert.equal(await controller.deploy(candidate), true)
        assert.equal(
            JSON.parse(await readFile(statePath, 'utf8')).activeSlot,
            'green',
        )
        assert.equal((await stat(statePath)).mode & 0o777, 0o644)
    } finally {
        process.umask(previous)
    }
})

test('falha pública restaura admissões sem parar a candidata, inclusive após interrupção', async (t) => {
    const directory = await mkdtemp(join(tmpdir(), 'gmm-public-'))
    t.after(() => rm(directory, { recursive: true, force: true }))
    const statePath = join(directory, 'state.json')
    const state = async () => JSON.parse(await readFile(statePath, 'utf8'))
    const stopped = []
    let broken = true
    const controller = await openController({
        statePath,
        start: async () => {},
        stop: async (slot) => stopped.push(slot),
        verify: async () => {},
        verifyPublic: async (slot, sha) => {
            assert.equal(slot, 'green')
            assert.equal(sha, candidate)
            assert.equal((await state()).activeSlot, 'green')
            if (broken) throw Error('CSS público ausente')
        },
        count: async () => 0,
        minRollbackMs: 0,
        log: () => {},
    })
    await controller.bootstrap(old)
    await assert.rejects(controller.deploy(candidate), /CSS público ausente/)
    assert.equal((await state()).activeSlot, 'blue')
    assert.deepEqual((await state()).slots, { blue: old, green: candidate })
    assert.deepEqual(stopped, [])

    await writeFile(
        statePath,
        JSON.stringify({
            activeSlot: 'green',
            slots: { blue: old, green: candidate },
            pendingPublication: true,
            switchedAt: 1,
        }),
    )
    broken = false
    assert.equal(await controller.deploy(candidate), true)
    assert.equal((await state()).activeSlot, 'green')
    assert.equal((await state()).pendingPublication, undefined)
    assert.deepEqual(stopped, [])
})
