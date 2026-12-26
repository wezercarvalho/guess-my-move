import { BackSide, Mesh, ShaderMaterial, SphereGeometry } from 'three'

import { NIGHT_GLSL, NIGHT_OUTPUT, type NightLayer, type NightUniforms, glslColor } from './atmosphere.js'

/** Céu da hora azul: degradê, faixa do poente e nuvens escuras que derivam devagar. */
export function createSky(uniforms: NightUniforms): NightLayer {
    const geometry = new SphereGeometry(1900, 32, 20)
    const material = new ShaderMaterial({
        uniforms: { ...uniforms },
        side: BackSide,
        depthWrite: false,
        vertexShader: /* glsl */ `
            varying vec3 vDirection;
            void main() {
                vDirection = position;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }
        `,
        fragmentShader: /* glsl */ `
            ${NIGHT_GLSL}
            varying vec3 vDirection;
            void main() {
                vec3 dir = normalize(vDirection);
                vec3 color = skyTone(dir);
                if (dir.y > .003) {
                    // Nuvens num plano acima da cidade: achatam e se juntam perto do horizonte.
                    vec2 plane = dir.xz / (dir.y + .14);
                    vec2 drift = vec2(uTime * .0006, uTime * .0003);
                    // Linhas inclinadas e deformadas escondem a grade do ruído e desfiam as bordas.
                    plane = mat2(.88, .47, -.47, .88) * plane;
                    float warp = texture2D(uNoise, plane * .21 + drift).r;
                    plane += (warp - .5) * vec2(.5, .35);
                    float shape = texture2D(uNoise, plane * vec2(.11, .17) + drift).r;
                    float detail = texture2D(uNoise, plane * vec2(.47, .7) - drift * 1.7).r;
                    float wisp = texture2D(uNoise, plane * vec2(1.7, 2.6) + drift * 2.).r;
                    float mass = shape * .5 + detail * .32 + wisp * .18;
                    float cover = smoothstep(.45, .57, mass) * smoothstep(.003, .05, dir.y);
                    float s = sunsetFacing(dir.xz);
                    float low = exp(-dir.y * 7.) * pow(s, 8.);
                    vec3 shade = mix(${glslColor('#0b1a40')}, ${glslColor('#352c56')}, low);
                    shade *= .6 + .55 * (1. - smoothstep(.45, .7, detail * .5 + wisp * .5));
                    // A borda fina das nuvens pega a luz do poente.
                    float rim = smoothstep(.41, .47, mass) * (1. - smoothstep(.47, .54, mass));
                    color = mix(color, shade, cover * .9);
                    color += ${glslColor('#e07a8a')} * rim * low * .7 + ${glslColor('#5b82d8')} * rim * .05;
                }
                // Abaixo da linha do horizonte só existe a névoa da cidade distante.
                color = mix(hazeTone(dir), color, smoothstep(-.012, .03, dir.y));
                gl_FragColor = vec4(color, 1.);
                ${NIGHT_OUTPUT}
            }
        `,
    })
    const object = new Mesh(geometry, material)
    object.renderOrder = 10
    object.frustumCulled = false
    return {
        object,
        update: ({ camera }) => void object.position.copy(camera.position),
        dispose() {
            geometry.dispose()
            material.dispose()
        },
    }
}
