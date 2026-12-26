import { type City } from '@guess-my-move/swing'

import { randomSequence } from './atmosphere.js'

export type RooftopKind = 'box' | 'tank' | 'mast' | 'tower'

export interface RooftopItem {
    readonly kind: RooftopKind
    readonly x: number
    readonly y: number
    readonly z: number
    /** Largura, altura e profundidade, em metros. */
    readonly size: readonly [number, number, number]
    readonly seed: number
}

/** Casinhas e quiosques ficam sem equipamentos, que seriam maiores que eles. */
const MIN_HEIGHT = 8

/** Distância do ponto à borda do telhado; negativa quando ele está fora. */
function clearance(ring: readonly number[], x: number, z: number): number {
    let inside = false
    let nearest = Infinity
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const xi = ring[i] ?? 0, zi = ring[i + 1] ?? 0
        const dx = (ring[j] ?? 0) - xi, dz = (ring[j + 1] ?? 0) - zi
        if (zi > z !== zi + dz > z && x < (dx * (z - zi)) / dz + xi) inside = !inside
        const along = Math.max(0, Math.min(1, ((x - xi) * dx + (z - zi) * dz) / (dx * dx + dz * dz || 1)))
        nearest = Math.min(nearest, Math.hypot(xi + dx * along - x, zi + dz * along - z))
    }
    return inside ? nearest : -nearest
}

/** Casas de máquinas, caixas-d'água e antenas. São decoração: não entram na colisão. */
export function layoutRooftops(city: Pick<City, 'buildings'>): RooftopItem[] {
    const items: RooftopItem[] = []
    const tallest = [...city.buildings.keys()]
        .sort((a, b) => (city.buildings[b]?.height ?? 0) - (city.buildings[a]?.height ?? 0))
        .slice(0, 5)
    city.buildings.forEach(({ ring, height }, id) => {
        if (height < MIN_HEIGHT) return
        const random = randomSequence(id * 7919 + 13)
        const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1)
        const minX = Math.min(...xs), maxX = Math.max(...xs)
        const minZ = Math.min(...zs), maxZ = Math.max(...zs)
        const area = (maxX - minX) * (maxZ - minZ)
        const placed: { x: number; z: number; radius: number }[] = []
        const place = (kind: RooftopKind, size: [number, number, number]) => {
            const radius = Math.hypot(size[0], size[2]) / 2
            for (let attempt = 0; attempt < 6; attempt++) {
                const x = minX + random() * (maxX - minX), z = minZ + random() * (maxZ - minZ)
                if (placed.some((other) => Math.hypot(other.x - x, other.z - z) < other.radius + radius)) continue
                // Folga para a mureta e para o jogador alcançar a beirada.
                if (clearance(ring, x, z) < radius + 0.5) continue
                placed.push({ x, z, radius })
                // Alinhada à grade da cidade, como as casas de máquinas de verdade.
                items.push({ kind, x, y: height, z, size, seed: random() })
                return
            }
        }
        // Torres de TV vermelhas nos mais altos e em alguns outros, para aparecerem de toda avenida.
        if (tallest.includes(id) || (height > 50 && random() < 0.1)) place('tower', [9, 38 + random() * 14, 9])
        else if (height > 45) {
            const masts = 1 + Math.floor(random() * 3)
            for (let i = 0; i < masts; i++) place('mast', [1, 8 + random() * 13, 1])
        }
        const bulkheads = area > 160 ? 1 + Number(area > 900) + Number(area > 2200) : 0
        for (let i = 0; i < bulkheads; i++) {
            place('box', [4.5 + random() * 4, 3 + random() * 2.6, 4 + random() * 3.5])
        }
        const extras = Math.min(18, Math.floor(area / 80))
        for (let i = 0; i < extras; i++) {
            if (random() < 0.22) place('tank', [2.6, 3.8, 2.6])
            else place('box', [1.6 + random() * 2.2, 1 + random() * 1.2, 1.4 + random() * 1.8])
        }
    })
    return items
}
