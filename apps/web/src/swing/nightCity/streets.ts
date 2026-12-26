import { type City, type CityIndex, findSpawn } from '@guess-my-move/swing'
import { Group } from 'three'

import { type NightLayer, type NightUniforms } from './atmosphere.js'
import { createRoadSurface } from './roadSurface.js'
import { buildNetwork } from './streetNetwork.js'
import { createStreetLife } from './streetLife.js'
import { createTraffic } from './traffic.js'

/** Ruas ao nível do chão: asfalto, calçadas, tráfego, postes e árvores, numa só camada. */
export function createStreets(city: City, index: CityIndex, uniforms: NightUniforms): NightLayer {
    const network = buildNetwork(city.roads)
    const group = new Group()
    const layers: NightLayer[] = [createRoadSurface(network, uniforms), createTraffic(network, uniforms, findSpawn(index)), createStreetLife(network, index, uniforms)]
    for (const layer of layers) group.add(layer.object)
    return {
        object: group,
        update: (frame) => layers.forEach((layer) => layer.update?.(frame)),
        dispose: () => layers.forEach((layer) => layer.dispose()),
    }
}
