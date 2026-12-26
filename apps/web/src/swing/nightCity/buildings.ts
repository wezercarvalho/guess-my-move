import { type City } from '@guess-my-move/swing'
import { Group } from 'three'

import { type NightLayer, type NightUniforms } from './atmosphere.js'
import { createFacades } from './facades.js'
import { createRoofs } from './roofs.js'

export function createBuildings(city: City, uniforms: NightUniforms): NightLayer {
    const layers = [createFacades(city, uniforms), createRoofs(city, uniforms)]
    const object = new Group()
    object.add(...layers.map((layer) => layer.object))
    return {
        object,
        dispose() {
            for (const layer of layers) layer.dispose()
        },
    }
}
