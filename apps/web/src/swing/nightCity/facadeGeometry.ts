import { type City, type CityBuilding } from '@guess-my-move/swing'

import { signedArea } from '../cityGeometry.js'

/**
 * Famílias de fachada: vidro escuro entre pilares, faixas de janela, moradias com empenas de
 * concreto e, nos prédios baixos, a grelha aparente com vidraças de dois andares.
 */
export const FACADE = { glass: 0, ribbon: 1, homes: 2, frame: 3 } as const
export type FacadeFamily = (typeof FACADE)[keyof typeof FACADE]

/** Altura do térreo, com vitrines, e da mureta que contorna o telhado, em metros. */
export const LOBBY_HEIGHT = 5
export const PARAPET_HEIGHT = 1.1
const PARAPET_DEPTH = 0.35
/** Colunas um pouco aquém das vigas, para as duas frentes não disputarem o mesmo plano. */
const COLUMN_SETBACK = 0.88
/** Paredes mais curtas que isso ficam cegas: não cabe uma janela inteira. */
const MIN_WINDOW_WALL = 2.2
const MIN_BAY_WALL = 4

/** Janelas por vão entre colunas; as lojas do térreo e os andares acesos seguem os mesmos vãos. */
export const BAY_WINDOWS = 4

/** O que cada quadrilátero representa: parede, mureta, coluna ou viga em relevo. */
export const PART = { wall: 0, rim: 1, column: 2, beam: 3 } as const

interface FacadeModule {
    /** Largura da janela e altura do andar, em metros. */
    readonly cell: number
    readonly floor: number
    /** Largura e saliência das colunas, em metros. Ficam aquém do alcance do corpo do jogador. */
    readonly column: readonly [number, number]
}

const MODULES: Readonly<Record<FacadeFamily, FacadeModule>> = {
    [FACADE.glass]: { cell: 1.6, floor: 3.9, column: [2.2, 0.55] },
    [FACADE.ribbon]: { cell: 1.9, floor: 3.7, column: [0.7, 0.45] },
    [FACADE.homes]: { cell: 1.8, floor: 3.1, column: [1.1, 0.3] },
    [FACADE.frame]: { cell: 1.85, floor: 4.1, column: [1.15, 0.7] },
}

export interface FacadeData {
    readonly positions: Float32Array
    /** Normal da face. */
    readonly normals: Float32Array
    /** Posição na malha de janelas: u em janelas, v em andares acima do térreo. */
    readonly grid: Float32Array
    /** Largura da janela, altura do andar, janelas na parede e andares. */
    readonly size: Float32Array
    /** Semente do prédio, família, altura do telhado e parte (ver `PART`). */
    readonly info: Float32Array
    readonly indices: Uint32Array
}

/** Valor fixo entre 0 e 1 para cada prédio. */
export function buildingSeed(id: number): number {
    const value = Math.sin((id + 1) * 127.1) * 43758.5453
    return value - Math.floor(value)
}

export function facadeFamily(height: number, seed: number): FacadeFamily {
    // Usa outra casa decimal da semente, que já decide a cor e as luzes.
    const pick = (seed * 97) % 1
    if (height > 60) return pick < 0.62 ? FACADE.glass : pick < 0.8 ? FACADE.ribbon : FACADE.homes
    if (height > 24) return pick < 0.3 ? FACADE.glass : pick < 0.6 ? FACADE.ribbon : pick < 0.8 ? FACADE.homes : FACADE.frame
    return pick < 0.6 ? FACADE.frame : pick < 0.82 ? FACADE.ribbon : FACADE.homes
}

/** Janelas inteiras na parede, em vãos completos; zero nas curtas, que ficam cegas. */
function windowCount(family: FacadeFamily, length: number, cell: number): number {
    if (family === FACADE.glass) return length < MIN_WINDOW_WALL ? 0 : Math.max(1, Math.round(length / cell))
    if (length < MIN_BAY_WALL) return 0
    const windows = Math.max(1, Math.round(length / cell / BAY_WINDOWS)) * BAY_WINDOWS
    // A empena de concreto abre e fecha a parede das moradias.
    return family === FACADE.homes ? windows + 1 : windows
}

/** Paredes voltadas para fora, com janelas inteiras em cada face, e a mureta do telhado. */
export function buildFacades(city: Pick<City, 'buildings'>): FacadeData {
    const positions: number[] = []
    const normals: number[] = []
    const grid: number[] = []
    const size: number[] = []
    const info: number[] = []
    const indices: number[] = []

    const quad = (
        corners: readonly (readonly [number, number, number])[],
        normal: readonly [number, number, number],
        cells: readonly (readonly [number, number])[],
        wall: readonly [number, number, number, number],
        about: readonly [number, number, number, number],
    ) => {
        const base = positions.length / 3
        corners.forEach((corner, i) => {
            positions.push(...corner)
            normals.push(...normal)
            grid.push(...(cells[i] ?? [0, 0]))
            size.push(...wall)
            info.push(...about)
        })
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }

    const addBuilding = ({ ring, height }: CityBuilding, id: number) => {
        const seed = buildingSeed(id)
        const family = facadeFamily(height, seed)
        const { cell, floor, column } = MODULES[family]
        // Cada prédio tem a própria saliência: relevos vizinhos não disputam o mesmo plano.
        const depth = column[1] * (0.85 + 0.3 * ((seed * 41) % 1))
        const floors = Math.max(0, Math.floor((height - LOBBY_HEIGHT - 0.4) / floor))
        const floorHeight = floors ? (height - LOBBY_HEIGHT - 0.4) / floors : floor
        const top = height + PARAPET_HEIGHT
        const outward = signedArea(ring) > 0
        const count = ring.length / 2
        // O percurso deixa sempre o lado de fora à direita: a face e o eixo u ficam coerentes.
        const walls = Array.from({ length: count }, (_, i) => {
            const next = (i + 1) % count
            const [from, to] = outward ? [next, i] : [i, next]
            const ax = ring[from * 2] ?? 0, az = ring[from * 2 + 1] ?? 0
            const bx = ring[to * 2] ?? 0, bz = ring[to * 2 + 1] ?? 0
            const length = Math.hypot(bx - ax, bz - az)
            return { ax, az, bx, bz, length, tx: (bx - ax) / length, tz: (bz - az) / length, windows: windowCount(family, length, cell) }
        })
        for (let i = 0; i < count; i++) {
            const wallHere = walls[i]
            if (!wallHere || wallHere.length < 0.05) continue
            const { ax, az, bx, bz, length, tx, tz, windows } = wallHere
            const nx = -tz, nz = tx
            /** Quina saliente de 90° com outra parede de colunas: as duas frentes já a fecham. */
            const meets = (step: number, side: number) => {
                const other = walls[(i + step + count) % count]
                return !!other?.windows && (-other.tz * tx + other.tx * tz) * side > 0.98
            }
            const meetsAtStart = meets(outward ? 1 : -1, -1), meetsAtEnd = meets(outward ? -1 : 1, 1)
            const bays = windows ? Math.max(1, Math.round(windows / BAY_WINDOWS)) : 0
            const across = windows || length / cell
            const wall = [length / across, floorHeight, windows, floors] as const
            const v0 = -LOBBY_HEIGHT / floorHeight, v1 = (top - LOBBY_HEIGHT) / floorHeight
            quad(
                [[ax, 0, az], [bx, 0, bz], [bx, top, bz], [ax, top, az]],
                [nx, 0, nz],
                [[0, v0], [across, v0], [across, v1], [0, v1]],
                wall,
                [seed, family, height, PART.wall],
            )
            /**
             * Peça em relevo entre `from` e `to` metros da parede, com as faces que se veem. A tampa
             * de uma quina já fechada pela outra parede fica de fora: seria o mesmo plano duas vezes.
             */
            const relief = (from: number, to: number, low: number, high: number, part: number, depth: number) => {
                const x0 = ax + tx * from, z0 = az + tz * from, x1 = ax + tx * to, z1 = az + tz * to
                const ox = nx * depth, oz = nz * depth
                const about = [seed, family, height, part] as const
                const face = [[from, low], [to, low], [to, high], [from, high]] as const
                quad([[x0 + ox, low, z0 + oz], [x1 + ox, low, z1 + oz], [x1 + ox, high, z1 + oz], [x0 + ox, high, z0 + oz]],
                    [nx, 0, nz], face, wall, about)
                if (part === PART.column) {
                    if (from >= 0 || !meetsAtStart) quad([[x0, low, z0], [x0 + ox, low, z0 + oz], [x0 + ox, high, z0 + oz], [x0, high, z0]],
                        [-tx, 0, -tz], face, wall, about)
                    if (to <= length || !meetsAtEnd) quad([[x1 + ox, low, z1 + oz], [x1, low, z1], [x1, high, z1], [x1 + ox, high, z1 + oz]],
                        [tx, 0, tz], face, wall, about)
                    return
                }
                quad([[x0 + ox, high, z0 + oz], [x1 + ox, high, z1 + oz], [x1, high, z1], [x0, high, z0]],
                    [0, 1, 0], face, wall, about)
                quad([[x0, low, z0], [x1, low, z1], [x1 + ox, low, z1 + oz], [x0 + ox, low, z0 + oz]],
                    [0, -1, 0], face, wall, about)
            }
            if (bays && column[0]) {
                // Torres de vidro e moradias só têm pilar nas pontas; nas demais, todo vão.
                const endsOnly = family === FACADE.glass || family === FACADE.homes
                const half = Math.min(column[0], length * 0.14) / (endsOnly ? 1 : 2)
                const steps = endsOnly ? 1 : bays
                const inset = depth * COLUMN_SETBACK
                for (let step = 0; step <= steps; step++) {
                    const middle = (length * step) / steps
                    // Nas quinas a peça avança a própria saliência e encosta na da outra parede.
                    const start = step ? middle - half : -inset
                    relief(start, step < steps ? middle + half : length + inset, 0, top, PART.column, inset)
                }
            }
            if (bays && family === FACADE.frame) {
                const beam = 0.55
                relief(-depth, length + depth, Math.max(LOBBY_HEIGHT, top - 2), top, PART.beam, depth)
                for (let level = 0; level < floors - 1; level += 2) {
                    const y = LOBBY_HEIGHT + level * floorHeight
                    relief(-depth, length + depth, y - beam, y + beam * 0.4, PART.beam, depth)
                }
            }
            const ix = nx * PARAPET_DEPTH, iz = nz * PARAPET_DEPTH
            const rim = [seed, family, height, PART.rim] as const
            const along = [[0, 0], [length, 0], [length, 1], [0, 1]] as const
            quad(
                [[ax, top, az], [bx, top, bz], [bx - ix, top, bz - iz], [ax - ix, top, az - iz]],
                [0, 1, 0],
                along,
                wall,
                rim,
            )
            quad(
                [
                    [bx - ix, height, bz - iz],
                    [ax - ix, height, az - iz],
                    [ax - ix, top, az - iz],
                    [bx - ix, top, bz - iz],
                ],
                [-nx, 0, -nz],
                along,
                wall,
                rim,
            )
        }
    }
    city.buildings.forEach(addBuilding)
    return {
        positions: Float32Array.from(positions),
        normals: Float32Array.from(normals),
        grid: Float32Array.from(grid),
        size: Float32Array.from(size),
        info: Float32Array.from(info),
        indices: Uint32Array.from(indices),
    }
}
