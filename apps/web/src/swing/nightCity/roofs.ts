import { type City } from '@guess-my-move/swing'
import {
    AdditiveBlending,
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
    CylinderGeometry,
    DoubleSide,
    Group,
    InstancedBufferAttribute,
    InstancedMesh,
    Mesh,
    Object3D,
    PlaneGeometry,
    ShaderMaterial,
} from 'three'

import { buildRoofs } from '../cityGeometry.js'
import { NIGHT_GLSL, NIGHT_OUTPUT, type NightLayer, type NightUniforms, glslColor } from './atmosphere.js'
import { NIGHT_LIGHT_GLSL } from './facades.js'
import { type RooftopItem, layoutRooftops } from './rooftopLayout.js'

function roofMaterial(uniforms: NightUniforms): ShaderMaterial {
    return new ShaderMaterial({
        uniforms: { ...uniforms },
        side: DoubleSide,
        vertexShader: /* glsl */ `
            varying vec3 vWorld;
            void main() {
                vWorld = position;
                gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
            }
        `,
        fragmentShader: /* glsl */ `
            ${NIGHT_GLSL}
            ${NIGHT_LIGHT_GLSL}
            varying vec3 vWorld;
            void main() {
                vec3 ray = normalize(vWorld - cameraPosition);
                vec4 wide = texture2D(uNoise, vWorld.xz / 47. + floor(vWorld.y + .5) * .13);
                vec4 fine = texture2D(uNoise, mat2(.8, .6, -.6, .8) * vWorld.xz / 6.1);
                // Mantas asfálticas com emendas; a chuva recente deixa poças que espelham o céu.
                float w = fwidth(vWorld.x) + fwidth(vWorld.z) + 1e-4;
                vec2 sheet = abs(fract(vWorld.xz / vec2(4., 12.)) - .5) * vec2(4., 12.);
                float seam = max(1. - smoothstep(.03, .03 + w, .5 * 4. - sheet.x), 1. - smoothstep(.03, .03 + w, .5 * 12. - sheet.y));
                float kind = hash12(vec2(floor(vWorld.y * 10. + .5), 3.));
                vec3 albedo = mix(${glslColor('#3a3c42')}, ${glslColor('#77736d')}, kind * kind);
                albedo *= .4 + .55 * wide.g + .3 * fine.g + .4 * (fine.b - .5);
                albedo *= 1. - .3 * seam * (1. - smoothstep(.1, .5, w));
                vec3 color = albedo * nightLight(vec3(0., 1., 0.), 200.) * 1.5;
                float puddle = smoothstep(.52, .74, wide.g * .65 + fine.g * .35);
                vec3 bounce = reflect(ray, vec3(0., 1., 0.));
                float fresnel = .08 + .8 * pow(max(1. - abs(ray.y), 0.), 3.);
                color = mix(color * (1. - .4 * puddle), skyTone(bounce), fresnel * (.1 + .4 * puddle));
                gl_FragColor = vec4(nightHaze(color, vWorld), 1.);
                ${NIGHT_OUTPUT}
            }
        `,
    })
}

function machineMaterial(uniforms: NightUniforms): ShaderMaterial {
    return new ShaderMaterial({
        uniforms: { ...uniforms },
        vertexShader: /* glsl */ `
            attribute float aSeed;
            varying vec3 vWorld;
            varying vec3 vLocal;
            varying vec3 vNormal;
            flat varying vec4 vShape;
            void main() {
                vec4 world = instanceMatrix * vec4(position, 1.);
                vShape = vec4(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz), aSeed);
                vWorld = world.xyz;
                vLocal = position * vShape.xyz;
                vNormal = normal;
                gl_Position = projectionMatrix * viewMatrix * world;
            }
        `,
        fragmentShader: /* glsl */ `
            ${NIGHT_GLSL}
            ${NIGHT_LIGHT_GLSL}
            varying vec3 vWorld;
            varying vec3 vLocal;
            varying vec3 vNormal;
            flat varying vec4 vShape;
            void main() {
                vec3 normal = normalize(vNormal);
                float seed = vShape.w;
                bool flank = abs(normal.x) > .5;
                // Posição na face, a partir do centro, e o tamanho dela.
                vec2 p = abs(normal.y) > .5 ? vLocal.xz : vec2(flank ? vLocal.z : vLocal.x, vLocal.y);
                float wide = flank ? vShape.z : vShape.x;
                float w = max(fwidth(p.x), fwidth(p.y)) + 1e-4;
                float near = 1. - smoothstep(.06, .2, w);
                vec4 stain = texture2D(uNoise, (vLocal.xy + vLocal.zy) / 6. + seed);
                bool house = vShape.y > 2.4;
                vec3 albedo = house ? mix(${glslColor('#75746f')}, ${glslColor('#9d968c')}, fract(seed * 7.))
                    : mix(${glslColor('#596069')}, ${glslColor('#8d9196')}, fract(seed * 7.));
                albedo *= .55 + .6 * stain.g;
                vec3 glow = vec3(0.);
                if (normal.y > .5) {
                    // Ventilador redondo no topo dos aparelhos; laje simples nas casas de máquinas.
                    float turn = length(p) / (.4 * min(vShape.x, vShape.z));
                    float edge = w / (.4 * min(vShape.x, vShape.z));
                    if (!house) albedo *= 1. - .7 * (1. - smoothstep(1. - edge, 1. + edge, turn)) * (.75 + .25 * step(.5, fract(turn * 4.))) * near;
                } else if (house) {
                    // Porta com luminária: a luz quente escorre pela parede.
                    vec2 q = p - vec2((fract(seed * 17.) - .5) * wide * .5, 0.);
                    float has = step(.35, fract(seed * 5.)) * step(.5, fract(seed * 3. + (flank ? .5 : 0.)));
                    float door = band(q.x, -.5, .5, w) * band(q.y, -1., 2.1, w) * has;
                    albedo *= 1. - .6 * door;
                    vec2 lamp = q - vec2(0., 2.45);
                    glow = ${glslColor('#ffb055')} * has * (albedo * 1.8 * exp(-dot(lamp, lamp) * .7) + 1.6 * exp(-dot(lamp, lamp) * 60.));
                    float joint = 1. - smoothstep(.02, .02 + w, abs(fract(p.y / 1.2) - .5) * 1.2);
                    albedo *= 1. - .25 * joint * near;
                } else {
                    float slats = smoothstep(.25, .45, abs(fract(p.y * 7.) - .5)) * band(p.x, -wide * .4, wide * .4, w) * band(p.y, .15, vShape.y - .15, w);
                    albedo *= 1. - .6 * mix(.4, slats, near);
                }
                // Escurece junto à laje, onde a luz do céu chega menos.
                float foot = normal.y > .5 ? 1. : .55 + .45 * smoothstep(0., 1.1, vLocal.y);
                gl_FragColor = vec4(nightHaze(albedo * nightLight(normal, 200.) * foot + glow, vWorld), 1.);
                ${NIGHT_OUTPUT}
            }
        `,
    })
}

/** Antenas em treliça: planos cruzados em que o shader recorta as barras. */
function mastMaterial(uniforms: NightUniforms): ShaderMaterial {
    return new ShaderMaterial({
        uniforms: { ...uniforms },
        side: DoubleSide,
        vertexShader: /* glsl */ `
            attribute float aSeed;
            varying vec2 vPlane;
            varying vec3 vWorld;
            flat varying vec3 vShape;
            void main() {
                float tall = length(instanceMatrix[1].xyz);
                float wide = length(instanceMatrix[0].xyz);
                vShape = vec3(wide, tall, aSeed);
                vPlane = vec2(uv.x * 2. - 1., uv.y);
                // A treliça afina até a ponta.
                vec3 local = position;
                local.xz *= mix(1., wide > 3. ? .06 : .3, pow(uv.y, .7));
                vec4 world = instanceMatrix * vec4(local, 1.);
                vWorld = world.xyz;
                gl_Position = projectionMatrix * viewMatrix * world;
            }
        `,
        fragmentShader: /* glsl */ `
            ${NIGHT_GLSL}
            varying vec2 vPlane;
            varying vec3 vWorld;
            flat varying vec3 vShape;
            void main() {
                bool tower = vShape.x > 3.;
                float cells = vShape.y / (tower ? 2.6 : .9);
                float y = vPlane.y * cells;
                float x = vPlane.x;
                float wx = fwidth(x) + 1e-4, wy = fwidth(y) + 1e-4;
                float bar = tower ? .1 : .16;
                float side = smoothstep(1. - bar - wx, 1. - bar, abs(x));
                float zig = abs(fract(y) * 2. - 1.) * 2. - 1.;
                float brace = 1. - smoothstep(bar * .8, bar * .8 + wx + wy * 2., min(abs(x - zig), abs(x + zig)));
                float ring = 1. - smoothstep(.07, .07 + wy, min(fract(y), 1. - fract(y)));
                float solid = max(side, max(brace, ring));
                // De longe a treliça vira um fio contínuo, em vez de sumir.
                solid = mix(solid, 1., smoothstep(.5, 1.4, wx));
                if (solid < .45) discard;
                vec3 color = ${glslColor('#5b6076')} * .5;
                if (tower) color = mix(${glslColor('#ff8a2e')}, ${glslColor('#e8303a')}, smoothstep(.1, .75, vPlane.y)) * (.75 + .5 * (1. - vPlane.y));
                gl_FragColor = vec4(nightHaze(color, vWorld), 1.);
                ${NIGHT_OUTPUT}
            }
        `,
    })
}

/** Luzes vermelhas de obstáculo: sprites pequenos com tamanho mínimo na tela. */
function beaconMaterial(uniforms: NightUniforms): ShaderMaterial {
    return new ShaderMaterial({
        uniforms: { ...uniforms },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        vertexShader: /* glsl */ `
            attribute float aSeed;
            varying vec2 vPlane;
            varying float vPower;
            uniform float uTime;
            void main() {
                vec4 view = viewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
                float far = -view.z;
                view.xy += position.xy * max(1.5, far * .012);
                // Pisca devagar; sem animação, fica acesa.
                float blink = .55 + .45 * cos(uTime * 2.4 + aSeed * 6.283);
                vPower = (uTime > 0. ? blink : 1.) * exp(-far / 900.);
                vPlane = position.xy * 2.;
                gl_Position = projectionMatrix * view;
            }
        `,
        fragmentShader: /* glsl */ `
            ${NIGHT_GLSL}
            varying vec2 vPlane;
            varying float vPower;
            void main() {
                float r = length(vPlane);
                float glow = pow(max(1. - r, 0.), 3.) * .8 + (1. - smoothstep(.1, .22, r)) * 1.6;
                gl_FragColor = vec4(vec3(1., .1, .07) * glow * vPower, 1.);
                ${NIGHT_OUTPUT}
            }
        `,
    })
}

function crossedPlanes(): BufferGeometry {
    const positions: number[] = [], uvs: number[] = [], indices: number[] = []
    for (const [dx, dz] of [[0.5, 0], [0, 0.5]] as const) {
        const base = positions.length / 3
        positions.push(-dx, 0, -dz, dx, 0, dz, dx, 1, dz, -dx, 1, -dz)
        uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3))
    geometry.setAttribute('uv', new BufferAttribute(Float32Array.from(uvs), 2))
    geometry.setIndex(indices)
    return geometry
}

/** Telhados com textura, máquinas, caixas-d'água, antenas e luzes de obstáculo. */
export function createRoofs(city: City, uniforms: NightUniforms): NightLayer {
    const group = new Group()
    const resources: { dispose(): void }[] = []
    const keep = <T extends { dispose(): void }>(item: T): T => {
        resources.push(item)
        return item
    }
    const data = buildRoofs(city)
    const surface = keep(new BufferGeometry())
    surface.setAttribute('position', new BufferAttribute(data.positions, 3))
    surface.setIndex(new BufferAttribute(data.indices, 1))
    group.add(new Mesh(surface, keep(roofMaterial(uniforms))))

    const items = layoutRooftops(city)
    const transform = new Object3D()
    const batch = (
        list: readonly RooftopItem[],
        geometry: BufferGeometry,
        material: ShaderMaterial,
        place: (item: RooftopItem) => void,
    ) => {
        geometry.setAttribute('aSeed', new InstancedBufferAttribute(Float32Array.from(list, ({ seed }) => seed), 1))
        const mesh = keep(new InstancedMesh(keep(geometry), material, list.length))
        list.forEach((item, i) => {
            place(item)
            transform.updateMatrix()
            mesh.setMatrixAt(i, transform.matrix)
        })
        mesh.frustumCulled = false
        group.add(mesh)
        return mesh
    }
    const standing = ({ x, y, z, size }: RooftopItem) => {
        transform.position.set(x, y, z)
        transform.scale.set(...size)
    }
    const machine = keep(machineMaterial(uniforms))
    const only = (...kinds: string[]) => items.filter(({ kind }) => kinds.includes(kind))
    batch(only('box'), new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), machine, standing)
    batch(only('tank'), new CylinderGeometry(0.42, 0.5, 1, 10).translate(0, 0.5, 0), machine, standing)
    const masts = only('mast', 'tower')
    batch(masts, crossedPlanes(), keep(mastMaterial(uniforms)), standing)
    const beacons = batch(masts, new PlaneGeometry(1, 1), keep(beaconMaterial(uniforms)), ({ x, y, z, size }) => {
        transform.position.set(x, y + size[1], z)
        transform.scale.set(1, 1, 1)
    })
    beacons.renderOrder = 20
    return {
        object: group,
        dispose() {
            for (const resource of resources) resource.dispose()
        },
    }
}
