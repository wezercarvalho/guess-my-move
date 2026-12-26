import { type CityRoad } from '@guess-my-move/swing'

/** Via contínua: vários pedaços colineares do mapa encadeados numa só polilinha. */
export interface Corridor {
    readonly id: number
    /** Largura média da pista, em metros. */
    readonly width: number
    /** Pontos `[x0, z0, x1, z1, ...]`, orientados para o lado positivo do eixo dominante. */
    readonly points: readonly number[]
    /** Distância acumulada até cada ponto; o último valor é o comprimento. */
    readonly cum: readonly number[]
    readonly length: number
}

/** Onde duas vias se cruzam; `ea`/`eb` são os meios-comprimentos da área de cruzamento em cada via. */
export interface Crossing {
    readonly x: number
    readonly z: number
    readonly a: number
    readonly b: number
    readonly sa: number
    readonly sb: number
    readonly ea: number
    readonly eb: number
}

/** Trecho de via entre dois cruzamentos (ou pontas); ali valem as faixas e as listras. */
export interface Span {
    readonly corridor: number
    readonly from: number
    readonly to: number
    readonly startsAtCrossing: boolean
    readonly endsAtCrossing: boolean
}

/** Intervalo ocupado por cruzamentos de uma via: o asfalto fica liso e sem faixas. */
export interface Plug {
    readonly corridor: number
    readonly from: number
    readonly to: number
}

export interface StreetNetwork {
    readonly corridors: readonly Corridor[]
    readonly crossings: readonly Crossing[]
    readonly spans: readonly Span[]
    readonly plugs: readonly Plug[]
}

/** Trecho reto de uma via, para o tráfego andar em linha sem cortar curvas. */
export interface Run {
    readonly corridor: number
    readonly x0: number
    readonly z0: number
    readonly dx: number
    readonly dz: number
    readonly length: number
    /** Distância, na via, do começo do trecho. */
    readonly s0: number
}

/** Medidas da rua que o chão, os postes e as árvores precisam combinar entre si. */
export const STREET = {
    sidewalk: 6,
    kerb: 0.28,
    lampGap: 28,
    lampPhase: 10,
    treeGap: 14,
    treePhase: 3,
} as const

const JOIN_DISTANCE = 3
const CORNER_COS = Math.cos((55 * Math.PI) / 180)
const JOIN_COS = Math.cos((20 * Math.PI) / 180)
const WIDTH_TOLERANCE = 2
const CROSS_TOLERANCE = 1.5
const MIN_SIN = 0.34
const MERGE_GAP = 6
const MIN_SPAN = 4

interface End {
    readonly piece: number
    readonly atEnd: boolean
    readonly x: number
    readonly z: number
    /** Direção unitária que sai do pedaço por essa ponta. */
    readonly ox: number
    readonly oz: number
}

function cleanLine(line: readonly number[]): number[] {
    const out: number[] = []
    for (let i = 0; i + 1 < line.length; i += 2) {
        const x = line[i] ?? 0, z = line[i + 1] ?? 0
        const n = out.length
        if (n >= 2 && Math.hypot(x - (out[n - 2] ?? 0), z - (out[n - 1] ?? 0)) < 0.5) continue
        out.push(x, z)
    }
    return out
}

/**
 * Quinas fechadas dentro de um mesmo pedaço dobrariam a fita do asfalto sobre si mesma: o pedaço
 * é cortado ali e a esquina vira um cruzamento entre duas vias.
 */
function splitAtCorners(line: readonly number[]): number[][] {
    const parts: number[][] = []
    let current: number[] = line.slice(0, 2)
    for (let i = 2; i + 1 < line.length; i += 2) {
        current.push(line[i] ?? 0, line[i + 1] ?? 0)
        if (i + 3 >= line.length) break
        const ax = (line[i] ?? 0) - (line[i - 2] ?? 0), az = (line[i + 1] ?? 0) - (line[i - 1] ?? 0)
        const bx = (line[i + 2] ?? 0) - (line[i] ?? 0), bz = (line[i + 3] ?? 0) - (line[i + 1] ?? 0)
        const cos = (ax * bx + az * bz) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1)
        if (cos < CORNER_COS) {
            parts.push(current)
            current = [line[i] ?? 0, line[i + 1] ?? 0]
        }
    }
    parts.push(current)
    return parts.filter((part) => part.length >= 4)
}

function outward(points: readonly number[], atEnd: boolean): [number, number] {
    const n = points.length / 2
    const [i, j] = atEnd ? [n - 1, Math.max(0, n - 2)] : [0, Math.min(1, n - 1)]
    // Usa um ponto até ~6 m para dentro, que é menos sensível a ruído do que o último segmento.
    let k = j
    const px = points[i * 2] ?? 0, pz = points[i * 2 + 1] ?? 0
    const step = atEnd ? -1 : 1
    while (k + step >= 0 && k + step < n && Math.hypot((points[k * 2] ?? 0) - px, (points[k * 2 + 1] ?? 0) - pz) < 6)
        k += step
    const dx = px - (points[k * 2] ?? 0), dz = pz - (points[k * 2 + 1] ?? 0)
    const length = Math.hypot(dx, dz) || 1
    return [dx / length, dz / length]
}

/** Liga as pontas colineares que se tocam e devolve as sequências de pedaços (com sentido). */
function chainPieces(pieces: readonly number[][], widths: readonly number[]): { piece: number; reversed: boolean }[][] {
    const ends: End[] = []
    pieces.forEach((points, piece) => {
        if (points.length < 4) return
        for (const atEnd of [false, true]) {
            const [ox, oz] = outward(points, atEnd)
            const at = atEnd ? points.length - 2 : 0
            ends.push({ piece, atEnd, x: points[at] ?? 0, z: points[at + 1] ?? 0, ox, oz })
        }
    })
    const cell = (v: number) => Math.floor(v / 8)
    const grid = new Map<string, number[]>()
    ends.forEach((end, index) => {
        const key = `${cell(end.x)},${cell(end.z)}`
        const list = grid.get(key)
        if (list) list.push(index)
        else grid.set(key, [index])
    })
    const candidates: { a: number; b: number; score: number }[] = []
    ends.forEach((end, a) => {
        for (let cx = cell(end.x) - 1; cx <= cell(end.x) + 1; cx++)
            for (let cz = cell(end.z) - 1; cz <= cell(end.z) + 1; cz++)
                for (const b of grid.get(`${cx},${cz}`) ?? []) {
                    const other = ends[b]
                    if (!other || b <= a || other.piece === end.piece) continue
                    const distance = Math.hypot(end.x - other.x, end.z - other.z)
                    const cos = -(end.ox * other.ox + end.oz * other.oz)
                    if (distance > JOIN_DISTANCE || cos < JOIN_COS) continue
                    if (Math.abs((widths[end.piece] ?? 0) - (widths[other.piece] ?? 0)) > WIDTH_TOLERANCE) continue
                    candidates.push({ a, b, score: distance + (1 - cos) * 40 })
                }
    })
    candidates.sort((p, q) => p.score - q.score || p.a - q.a || p.b - q.b)
    const link = new Map<number, number>()
    for (const { a, b } of candidates) {
        if (link.has(a) || link.has(b)) continue
        link.set(a, b)
        link.set(b, a)
    }
    // Cada pedaço tem as pontas 2p (início) e 2p+1 (fim) em `ends` quando válido.
    const endIndex = new Map<string, number>()
    ends.forEach((end, index) => endIndex.set(`${end.piece}:${end.atEnd ? 1 : 0}`, index))
    const used = new Set<number>()
    const chains: { piece: number; reversed: boolean }[][] = []
    const walk = (start: number, startReversed: boolean) => {
        const chain: { piece: number; reversed: boolean }[] = []
        let piece = start, reversed = startReversed
        while (!used.has(piece)) {
            used.add(piece)
            chain.push({ piece, reversed })
            // Saímos pela ponta oposta à de entrada.
            const exitEnd = endIndex.get(`${piece}:${reversed ? 0 : 1}`)
            const next = exitEnd === undefined ? undefined : link.get(exitEnd)
            const nextEnd = next === undefined ? undefined : ends[next]
            if (!nextEnd) break
            piece = nextEnd.piece
            reversed = nextEnd.atEnd
        }
        return chain
    }
    // Começa pelas pontas soltas; o que sobrar são laços fechados.
    for (let piece = 0; piece < pieces.length; piece++) {
        if (used.has(piece) || (pieces[piece]?.length ?? 0) < 4) continue
        const first = endIndex.get(`${piece}:0`)
        const last = endIndex.get(`${piece}:1`)
        if (first !== undefined && !link.has(first)) chains.push(walk(piece, false))
        else if (last !== undefined && !link.has(last)) chains.push(walk(piece, true))
    }
    for (let piece = 0; piece < pieces.length; piece++)
        if (!used.has(piece) && (pieces[piece]?.length ?? 0) >= 4) chains.push(walk(piece, false))
    return chains
}

function buildCorridor(
    id: number,
    chain: { piece: number; reversed: boolean }[],
    pieces: readonly number[][],
    widths: readonly number[],
): Corridor {
    let points: number[] = []
    let weighted = 0, total = 0
    for (const { piece, reversed } of chain) {
        const source = pieces[piece] ?? []
        const ordered: number[] = []
        for (let i = source.length - 2; i >= 0; i -= 2) if (reversed) ordered.push(source[i] ?? 0, source[i + 1] ?? 0)
        const line = reversed ? ordered : source
        let length = 0
        for (let i = 0; i + 3 < line.length; i += 2)
            length += Math.hypot((line[i + 2] ?? 0) - (line[i] ?? 0), (line[i + 3] ?? 0) - (line[i + 1] ?? 0))
        weighted += (widths[piece] ?? 8) * length
        total += length
        if (points.length >= 2) {
            // A junção entre pedaços vira o ponto médio das duas pontas.
            points[points.length - 2] = ((points[points.length - 2] ?? 0) + (line[0] ?? 0)) / 2
            points[points.length - 1] = ((points[points.length - 1] ?? 0) + (line[1] ?? 0)) / 2
            points.push(...line.slice(2))
        } else points = [...line]
    }
    // Orienta para o lado positivo do eixo dominante: o resultado não depende da ordem do mapa.
    const n = points.length
    const dx = (points[n - 2] ?? 0) - (points[0] ?? 0), dz = (points[n - 1] ?? 0) - (points[1] ?? 0)
    if (Math.abs(dx) >= Math.abs(dz) ? dx < 0 : dz < 0) {
        const flipped: number[] = []
        for (let i = n - 2; i >= 0; i -= 2) flipped.push(points[i] ?? 0, points[i + 1] ?? 0)
        points = flipped
    }
    const cum = [0]
    for (let i = 2; i < points.length; i += 2)
        cum.push((cum[cum.length - 1] ?? 0) + Math.hypot((points[i] ?? 0) - (points[i - 2] ?? 0), (points[i + 1] ?? 0) - (points[i - 1] ?? 0)))
    return { id, width: total > 0 ? Math.round((weighted / total) * 2) / 2 : 8, points, cum, length: cum[cum.length - 1] ?? 0 }
}

/** Ponto da via a `s` metros do começo, com a direção do segmento. */
export function pointAt(corridor: Corridor, s: number): { x: number; z: number; dx: number; dz: number } {
    const { points, cum } = corridor
    const clamped = Math.min(Math.max(s, 0), corridor.length)
    let i = 1
    while (i < cum.length - 1 && (cum[i] ?? 0) < clamped) i++
    const s0 = cum[i - 1] ?? 0
    const span = Math.max((cum[i] ?? 0) - s0, 1e-6)
    const t = (clamped - s0) / span
    const x0 = points[(i - 1) * 2] ?? 0, z0 = points[(i - 1) * 2 + 1] ?? 0
    const x1 = points[i * 2] ?? 0, z1 = points[i * 2 + 1] ?? 0
    return { x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, dx: (x1 - x0) / span, dz: (z1 - z0) / span }
}

/** Interseção de dois segmentos com folga em metros; devolve as distâncias ao longo de cada um. */
function intersect(
    ax: number, az: number, bx: number, bz: number,
    cx: number, cz: number, dx: number, dz: number,
): { ta: number; tb: number; sin: number } | undefined {
    const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz
    const lr = Math.hypot(rx, rz), ls = Math.hypot(sx, sz)
    if (lr < 1e-6 || ls < 1e-6) return undefined
    const cross = rx * sz - rz * sx
    const sin = Math.abs(cross) / (lr * ls)
    if (sin < MIN_SIN) return undefined
    const t = ((cx - ax) * sz - (cz - az) * sx) / cross
    const u = ((cx - ax) * rz - (cz - az) * rx) / cross
    const tolA = CROSS_TOLERANCE / lr, tolB = CROSS_TOLERANCE / ls
    if (t < -tolA || t > 1 + tolA || u < -tolB || u > 1 + tolB) return undefined
    return { ta: t * lr, tb: u * ls, sin }
}

function findCrossings(corridors: readonly Corridor[]): Crossing[] {
    const boxes = corridors.map((corridor) => {
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
        for (let i = 0; i < corridor.points.length; i += 2) {
            minX = Math.min(minX, corridor.points[i] ?? 0)
            maxX = Math.max(maxX, corridor.points[i] ?? 0)
            minZ = Math.min(minZ, corridor.points[i + 1] ?? 0)
            maxZ = Math.max(maxZ, corridor.points[i + 1] ?? 0)
        }
        return { minX: minX - 2, maxX: maxX + 2, minZ: minZ - 2, maxZ: maxZ + 2 }
    })
    const crossings: Crossing[] = []
    for (let a = 0; a < corridors.length; a++) {
        for (let b = a + 1; b < corridors.length; b++) {
            const boxA = boxes[a], boxB = boxes[b]
            const A = corridors[a], B = corridors[b]
            if (!boxA || !boxB || !A || !B) continue
            if (boxA.maxX < boxB.minX || boxB.maxX < boxA.minX || boxA.maxZ < boxB.minZ || boxB.maxZ < boxA.minZ) continue
            const found: Crossing[] = []
            for (let i = 0; i + 3 < A.points.length; i += 2) {
                const ax = A.points[i] ?? 0, az = A.points[i + 1] ?? 0, bx = A.points[i + 2] ?? 0, bz = A.points[i + 3] ?? 0
                const loX = Math.min(ax, bx) - CROSS_TOLERANCE, hiX = Math.max(ax, bx) + CROSS_TOLERANCE
                const loZ = Math.min(az, bz) - CROSS_TOLERANCE, hiZ = Math.max(az, bz) + CROSS_TOLERANCE
                for (let j = 0; j + 3 < B.points.length; j += 2) {
                    const cx = B.points[j] ?? 0, cz = B.points[j + 1] ?? 0, dx = B.points[j + 2] ?? 0, dz = B.points[j + 3] ?? 0
                    if (Math.max(cx, dx) < loX || Math.min(cx, dx) > hiX || Math.max(cz, dz) < loZ || Math.min(cz, dz) > hiZ) continue
                    const hit = intersect(ax, az, bx, bz, cx, cz, dx, dz)
                    if (!hit) continue
                    const sa = (A.cum[i / 2] ?? 0) + hit.ta, sb = (B.cum[j / 2] ?? 0) + hit.tb
                    if (found.some((other) => Math.abs(other.sa - sa) < 4 && Math.abs(other.sb - sb) < 4)) continue
                    const t = hit.ta / Math.max(Math.hypot(bx - ax, bz - az), 1e-6)
                    // A área de cruzamento é um paralelogramo; cobrimos com o retângulo que o contém.
                    const cot = Math.sqrt(Math.max(1 - hit.sin * hit.sin, 0)) / hit.sin
                    found.push({
                        x: ax + (bx - ax) * t,
                        z: az + (bz - az) * t,
                        a,
                        b,
                        sa,
                        sb,
                        ea: B.width / (2 * hit.sin) + (A.width / 2) * cot,
                        eb: A.width / (2 * hit.sin) + (B.width / 2) * cot,
                    })
                }
            }
            crossings.push(...found)
        }
    }
    return crossings
}

/** Parte cada via em trechos e “tampões” (cruzamentos) conforme os cruzamentos encontrados. */
function splitCorridors(corridors: readonly Corridor[], crossings: readonly Crossing[]): { spans: Span[]; plugs: Plug[] } {
    const spans: Span[] = [], plugs: Plug[] = []
    for (const corridor of corridors) {
        const raw: [number, number][] = []
        for (const c of crossings) {
            if (c.a === corridor.id) raw.push([c.sa - c.ea, c.sa + c.ea])
            else if (c.b === corridor.id) raw.push([c.sb - c.eb, c.sb + c.eb])
        }
        raw.sort((p, q) => p[0] - q[0])
        const merged: [number, number][] = []
        for (const [rawFrom, rawTo] of raw) {
            // Sobras curtas nas pontas viram parte do cruzamento, para não deixar buraco.
            const from = rawFrom < MIN_SPAN ? 0 : rawFrom
            const to = corridor.length - rawTo < MIN_SPAN ? corridor.length : Math.min(rawTo, corridor.length)
            const last = merged[merged.length - 1]
            if (last && from - last[1] < MERGE_GAP) last[1] = Math.max(last[1], to)
            else merged.push([from, to])
        }
        let cursor = 0
        for (const [from, to] of merged) {
            if (from > cursor)
                spans.push({ corridor: corridor.id, from: cursor, to: from, startsAtCrossing: cursor > 0, endsAtCrossing: true })
            plugs.push({ corridor: corridor.id, from, to })
            cursor = to
        }
        if (cursor < corridor.length)
            spans.push({ corridor: corridor.id, from: cursor, to: corridor.length, startsAtCrossing: cursor > 0, endsAtCrossing: false })
    }
    return { spans, plugs }
}

/** Sub-via de `corridor` entre as distâncias `from` e `to`, com as quinas que houver no meio. */
function slice(corridor: Corridor, from: number, to: number, id: number): Corridor {
    const points: number[] = []
    const cum: number[] = []
    const add = (s: number) => {
        const p = pointAt(corridor, s)
        points.push(p.x, p.z)
        cum.push(s - from)
    }
    add(from)
    for (const s of corridor.cum) if (s > from + 0.5 && s < to - 0.5) add(s)
    add(to)
    return { id, width: corridor.width, points, cum, length: to - from }
}

/**
 * O mapa repete vias: trechos sobrepostos, na mesma direção, desenhariam o asfalto duas vezes e
 * duplicariam o tráfego. Mantém a via mais larga (ou a de menor id) e corta fora o trecho coberto.
 */
function trimShadowed(corridors: readonly Corridor[]): Corridor[] {
    const cell = 32
    const cellKey = (cx: number, cz: number) => (cx + 2048) * 4096 + (cz + 2048)
    // Segmentos em arrays planos (x0, z0, x1, z1, corredor) para não gerar lixo na consulta.
    const flat: number[] = []
    const grid = new Map<number, number[]>()
    for (const corridor of corridors)
        for (let i = 0; i + 3 < corridor.points.length; i += 2) {
            const x0 = corridor.points[i] ?? 0, z0 = corridor.points[i + 1] ?? 0
            const x1 = corridor.points[i + 2] ?? 0, z1 = corridor.points[i + 3] ?? 0
            const id = flat.length / 5
            flat.push(x0, z0, x1, z1, corridor.id)
            const reach = 8
            for (let cx = Math.floor((Math.min(x0, x1) - reach) / cell); cx <= Math.floor((Math.max(x0, x1) + reach) / cell); cx++)
                for (let cz = Math.floor((Math.min(z0, z1) - reach) / cell); cz <= Math.floor((Math.max(z0, z1) + reach) / cell); cz++) {
                    const list = grid.get(cellKey(cx, cz))
                    if (list) list.push(id)
                    else grid.set(cellKey(cx, cz), [id])
                }
        }
    const shadowed = (corridor: Corridor, x: number, z: number, dx: number, dz: number): boolean => {
        for (const id of grid.get(cellKey(Math.floor(x / cell), Math.floor(z / cell))) ?? []) {
            const base = id * 5
            const other = corridors[flat[base + 4] ?? 0]
            if (!other || other.id === corridor.id) continue
            if (!(other.width > corridor.width + 0.5 || (Math.abs(other.width - corridor.width) <= 0.5 && other.id < corridor.id))) continue
            const x0 = flat[base] ?? 0, z0 = flat[base + 1] ?? 0
            const vx = (flat[base + 2] ?? 0) - x0, vz = (flat[base + 3] ?? 0) - z0
            const length = Math.hypot(vx, vz) || 1
            if (Math.abs((vx * dx + vz * dz) / length) < 0.94) continue
            const t = Math.min(Math.max(((x - x0) * vx + (z - z0) * vz) / (length * length), 0), 1)
            if (Math.hypot(x - x0 - vx * t, z - z0 - vz * t) < Math.max(1.5, other.width * 0.35)) return true
        }
        return false
    }
    const result: Corridor[] = []
    for (const corridor of corridors) {
        let runStart = -1
        const flush = (end: number) => {
            if (runStart >= 0 && end - runStart >= 6) result.push(slice(corridor, runStart, end, result.length))
            runStart = -1
        }
        // Percorre os segmentos em ordem, amostrando a cada ~3 m.
        for (let i = 0; i + 3 < corridor.points.length; i += 2) {
            const x0 = corridor.points[i] ?? 0, z0 = corridor.points[i + 1] ?? 0
            const length = (corridor.cum[i / 2 + 1] ?? 0) - (corridor.cum[i / 2] ?? 0)
            const dx = ((corridor.points[i + 2] ?? 0) - x0) / (length || 1), dz = ((corridor.points[i + 3] ?? 0) - z0) / (length || 1)
            const count = Math.max(1, Math.ceil(length / 3))
            for (let k = 0; k < count; k++) {
                const along = (k / count) * length
                const s = (corridor.cum[i / 2] ?? 0) + along
                const hidden = shadowed(corridor, x0 + dx * along, z0 + dz * along, dx, dz)
                if (!hidden && runStart < 0) runStart = s
                else if (hidden && runStart >= 0) flush(s)
            }
        }
        if (runStart >= 0) flush(corridor.length)
    }
    return result
}

/** Monta a rede: encadeia os pedaços, acha os cruzamentos e divide as vias. Determinístico. */
export function buildNetwork(roads: readonly CityRoad[]): StreetNetwork {
    const pieces: number[][] = []
    const widths: number[] = []
    for (const road of roads)
        for (const part of splitAtCorners(cleanLine(road.line))) {
            pieces.push(part)
            widths.push(road.width)
        }
    const chained = chainPieces(pieces, widths)
        .map((chain, id) => buildCorridor(id, chain, pieces, widths))
        .filter((corridor) => corridor.length > 1)
        .map((corridor, id) => ({ ...corridor, id }))
    const corridors = trimShadowed(chained)
    const crossings = findCrossings(corridors)
    return { corridors, crossings, ...splitCorridors(corridors, crossings) }
}

/** Distância da posição `s` da via até a borda do cruzamento mais próximo (0 dentro dele). */
export function crossingClearance(network: StreetNetwork, corridor: number, s: number): number {
    let best = Infinity
    for (const plug of network.plugs) {
        if (plug.corridor !== corridor) continue
        best = Math.min(best, s < plug.from ? plug.from - s : s > plug.to ? s - plug.to : 0)
    }
    return best
}

/** Divide a via em trechos retos, dentro de `tolerance` metros da corda. */
export function straightRuns(corridor: Corridor, tolerance = 0.8): Run[] {
    const runs: Run[] = []
    const n = corridor.points.length / 2
    let i = 0
    while (i < n - 1) {
        let j = i + 1
        const x0 = corridor.points[i * 2] ?? 0, z0 = corridor.points[i * 2 + 1] ?? 0
        while (j < n - 1) {
            const x1 = corridor.points[(j + 1) * 2] ?? 0, z1 = corridor.points[(j + 1) * 2 + 1] ?? 0
            const length = Math.hypot(x1 - x0, z1 - z0) || 1
            let fits = true
            for (let k = i + 1; k <= j && fits; k++) {
                const px = (corridor.points[k * 2] ?? 0) - x0, pz = (corridor.points[k * 2 + 1] ?? 0) - z0
                fits = Math.abs(px * (z1 - z0) - pz * (x1 - x0)) / length <= tolerance
            }
            if (!fits) break
            j++
        }
        const x1 = corridor.points[j * 2] ?? 0, z1 = corridor.points[j * 2 + 1] ?? 0
        const length = Math.hypot(x1 - x0, z1 - z0)
        if (length > 1e-3)
            runs.push({ corridor: corridor.id, x0, z0, dx: (x1 - x0) / length, dz: (z1 - z0) / length, length, s0: corridor.cum[i] ?? 0 })
        i = j
    }
    return runs
}

/** Consulta espacial das vias: quão longe um ponto está da borda do asfalto mais próximo. */
export interface RoadQuery {
    /** Distância até a borda do asfalto (negativa dentro dele), ignorando a via `skip`. Máximo 40. */
    gap(x: number, z: number, skip?: number): number
}

const QUERY_CELL = 48
const QUERY_REACH = 40

export function createRoadQuery(network: StreetNetwork): RoadQuery {
    const cells = new Map<string, number[]>()
    const segments: { corridor: number; x0: number; z0: number; x1: number; z1: number; half: number }[] = []
    for (const corridor of network.corridors) {
        for (let i = 0; i + 3 < corridor.points.length; i += 2) {
            const x0 = corridor.points[i] ?? 0, z0 = corridor.points[i + 1] ?? 0
            const x1 = corridor.points[i + 2] ?? 0, z1 = corridor.points[i + 3] ?? 0
            const id = segments.length
            const half = corridor.width / 2
            segments.push({ corridor: corridor.id, x0, z0, x1, z1, half })
            const reach = half + QUERY_REACH
            for (let cx = Math.floor((Math.min(x0, x1) - reach) / QUERY_CELL); cx <= Math.floor((Math.max(x0, x1) + reach) / QUERY_CELL); cx++)
                for (let cz = Math.floor((Math.min(z0, z1) - reach) / QUERY_CELL); cz <= Math.floor((Math.max(z0, z1) + reach) / QUERY_CELL); cz++) {
                    const key = `${cx},${cz}`
                    const list = cells.get(key)
                    if (list) list.push(id)
                    else cells.set(key, [id])
                }
        }
    }
    return {
        gap(x, z, skip = -1) {
            let best = QUERY_REACH
            for (const id of cells.get(`${Math.floor(x / QUERY_CELL)},${Math.floor(z / QUERY_CELL)}`) ?? []) {
                const seg = segments[id]
                if (!seg || seg.corridor === skip) continue
                const vx = seg.x1 - seg.x0, vz = seg.z1 - seg.z0
                const t = Math.min(Math.max(((x - seg.x0) * vx + (z - seg.z0) * vz) / (vx * vx + vz * vz || 1), 0), 1)
                best = Math.min(best, Math.hypot(x - seg.x0 - vx * t, z - seg.z0 - vz * t) - seg.half)
            }
            return best
        },
    }
}
