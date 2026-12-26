import { type City, type CityIndex, type SwingState } from '@guess-my-move/swing'
import { Fog, Group, type PerspectiveCamera } from 'three'

import { NIGHT_FOG, type NightLayer, type NightUniforms, noiseTexture } from './nightCity/atmosphere.js'
import { createBuildings } from './nightCity/buildings.js'
import { type FrameBudget, createFrameBudget } from './nightCity/frameBudget.js'
import { createSky } from './nightCity/sky.js'
import { createSkyline } from './nightCity/skyline.js'
import { createStreets } from './nightCity/streets.js'
import { type NightWebs, createWebs } from './nightCity/webs.js'

/** Cena completa do visual Detalhado; o renderizador só a liga, desliga e libera. */
export interface BlueHourScene {
    readonly group: Group
    readonly fog: Fog
    readonly webs: Pick<NightWebs, 'show'>
    /** Decide a resolução do desenho; vem junto para o Clássico não carregar este código. */
    readonly budget: FrameBudget
    /** `time` em segundos, de qualquer origem: a cena conta a partir do primeiro quadro. */
    update(state: SwingState, camera: PerspectiveCamera, time: number): void
    dispose(): void
}

export function createBlueHourScene(
    city: City,
    index: CityIndex,
    /** Movimento reduzido, lido a cada quadro: a preferência pode mudar com o jogo aberto. */
    still: () => boolean = () => false,
): BlueHourScene {
    const group = new Group()
    const layers: NightLayer[] = []
    const noise = noiseTexture()
    const uniforms: NightUniforms = { uTime: { value: 0 }, uNoise: { value: noise } }
    let webs: NightWebs
    let start = Number.NaN
    const dispose = () => {
        for (const layer of layers) layer.dispose()
        noise.dispose()
    }
    const add = (layer: NightLayer) => {
        layers.push(layer)
        group.add(layer.object)
    }
    try {
        add(createSky(uniforms))
        add(createSkyline(uniforms))
        add(createStreets(city, index, uniforms))
        add(createBuildings(city, uniforms))
        webs = createWebs(uniforms)
        add(webs)
    } catch (error) {
        dispose()
        throw error
    }
    return {
        group,
        webs,
        budget: createFrameBudget(),
        fog: new Fog(NIGHT_FOG, 120, 1150),
        update({ position }, camera, time) {
            // Relógio curto: numa aba aberta há dias, o tempo da página perde precisão na placa.
            if (Number.isNaN(start)) start = time
            uniforms.uTime.value = still() ? 0 : time - start
            for (const layer of layers) layer.update?.({ position, camera, time: uniforms.uTime.value })
        },
        dispose,
    }
}
