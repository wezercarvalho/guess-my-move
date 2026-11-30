import { randomUUID } from 'node:crypto'
import { chmod, link, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { readRelease } from './release-router.mjs'

async function writeState(path, state, initialize = false) {
    const temporary = `${path}.${randomUUID()}`
    try {
        await writeFile(temporary, JSON.stringify(state) + '\n', {
            flag: 'wx',
            mode: 0o600,
        })
        // Os slots leem somente o manifesto público, inclusive sob umask 077.
        await chmod(temporary, 0o644)
        if (initialize) await link(temporary, path)
        else await rename(temporary, path)
    } finally {
        await rm(temporary, { force: true })
    }
}

export async function openController({
    statePath,
    start,
    verify,
    count,
    stop,
    now = Date.now,
    minRollbackMs = 300_000,
    log = console.log,
}) {
    async function state() {
        const current = JSON.parse(await readFile(statePath, 'utf8'))
        if (!readRelease(current)) throw new Error('Estado de release inválido')
        return current
    }

    const other = (slot) => (slot === 'blue' ? 'green' : 'blue')

    async function reap(current) {
        const draining = other(current.activeSlot)
        if (!current.slots[draining]) return true
        const rooms = await count(draining)
        if (!Number.isSafeInteger(rooms) || rooms < 0)
            throw new Error('Contagem de salas indisponível')
        const elapsedMs = Math.max(0, now() - current.switchedAt)
        log(JSON.stringify({ draining, rooms, elapsedMs }))
        if (rooms !== 0 || elapsedMs < minRollbackMs) return false
        // A admissão já está fechada nesse slot. Em caso de queda entre stop e rename,
        // a próxima execução do operador exige reconciliação em vez de escolher outro destino.
        await stop(draining)
        delete current.slots[draining]
        await writeState(statePath, current)
        return true
    }

    return {
        async bootstrap(revision) {
            if (!/^[0-9a-f]{40}$/.test(revision ?? ''))
                throw new Error('SHA inválido')
            const existing = await readFile(statePath, 'utf8').catch(
                (error) => {
                    if (error.code !== 'ENOENT') throw error
                    return null
                },
            )
            if (existing !== null)
                throw new Error('Já existe estado. Use deploy ou rollback.')
            await start('blue', revision)
            await verify('blue', revision)
            await writeState(
                statePath,
                {
                    activeSlot: 'blue',
                    slots: { blue: revision },
                    switchedAt: now(),
                },
                true,
            )
        },
        async drain() {
            return reap(await state())
        },
        async deploy(revision) {
            if (!/^[0-9a-f]{40}$/.test(revision))
                throw new Error('SHA inválido')
            const current = await state()
            if (current.slots[current.activeSlot] === revision) return true
            if (!(await reap(current))) return false
            const candidate = other(current.activeSlot)
            await start(candidate, revision)
            try {
                await verify(candidate, revision)
            } catch (error) {
                await stop(candidate)
                throw error
            }
            await writeState(statePath, {
                activeSlot: candidate,
                slots: { ...current.slots, [candidate]: revision },
                switchedAt: now(),
            })
            return true
        },
        async rollback() {
            const current = await state()
            const candidate = other(current.activeSlot)
            const revision = current.slots[candidate]
            if (!revision) throw new Error('Slot anterior já liberado')
            await verify(candidate, revision)
            await writeState(statePath, {
                ...current,
                activeSlot: candidate,
                switchedAt: now(),
            })
        },
    }
}
