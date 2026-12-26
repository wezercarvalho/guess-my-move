/** Compares the same camera path with the real renderer and live trackers. */
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createServer } from 'vite'

const require = createRequire(import.meta.url)
const playwright = process.env.GMM_PLAYWRIGHT_PATH
if (!playwright) throw new Error('Defina GMM_PLAYWRIGHT_PATH.')
const { chromium } = require(playwright)
const output = process.argv[2]
const modes = process.argv.includes('--classic-only')
    ? ['classic']
    : ['classic', 'detailed']
const fast = process.argv.includes('--quick')
const captureOnly = process.argv.includes('--capture-only')
const software = process.argv.includes('--software')
const realCamera = process.argv.includes('--camera-real')
const evidenceDirectory = process.env.GMM_SWING_BENCH_EVIDENCE
const server = await createServer({
    root: new URL('../', import.meta.url).pathname,
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
})
await server.listen()
let browser
try {
    browser = await chromium.launch({
        headless: !realCamera,
        ...(process.env.GMM_CHROMIUM_PATH
            ? { executablePath: process.env.GMM_CHROMIUM_PATH }
            : {}),
        args: [
            ...(realCamera
                ? []
                : [
                      '--use-fake-ui-for-media-stream',
                      '--use-fake-device-for-media-stream',
                  ]),
            ...(software
                ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
                : []),
        ],
    })
    const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        permissions: ['camera'],
    })
    const page = await context.newPage()
    page.on('pageerror', (error) => console.error(error))
    const shaderErrors = []
    page.on('console', (message) => {
        if (
            message.type() === 'error' &&
            /WebGLProgram|Shader Error/.test(message.text())
        )
            shaderErrors.push(message.text())
    })
    await page.goto(new URL('/swing.html', server.resolvedUrls.local[0]).href)
    const report = await page.evaluate(
        async ({ modes, fast, capture, captureOnly, realCamera }) => {
            const [rendererModule, catalog, hands, face] = await Promise.all([
                import('/src/swing/cityRenderer.ts'),
                fetch('/swing/midtown.json').then((response) =>
                    response.json(),
                ),
                import('/src/tracker/mediapipeTracker.ts'),
                import('/src/tracker/faceTracker.ts'),
            ])
            // Custo de cada quadro capturado, contado nas chamadas que chegam ao WebGL.
            const cost = { calls: 0, triangles: 0 }
            const gl = WebGL2RenderingContext.prototype
            for (const [name, countAt, instancesAt] of [
                ['drawArrays', 2],
                ['drawElements', 1],
                ['drawArraysInstanced', 2, 3],
                ['drawElementsInstanced', 1, 4],
            ]) {
                const original = gl[name]
                gl[name] = function (...args) {
                    cost.calls++
                    if (args[0] === gl.TRIANGLES)
                        cost.triangles +=
                            (args[countAt] / 3) * (args[instancesAt] ?? 1)
                    return original.apply(this, args)
                }
            }
            const canvas = document.createElement('canvas')
            document.body.replaceChildren(canvas)
            document.body.style.margin = '0'
            const renderer = rendererModule.createThreeRenderer(canvas, catalog)
            renderer.resize(1280, 800)
            const video = document.createElement('video')
            video.muted = true
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: 640, height: 480 },
            })
            video.srcObject = stream
            const [hand, head] = await Promise.all([
                hands.createMediaPipeHandTracker(
                    hands.realTwoHandGestureLoader,
                    'CPU',
                ),
                face.createMediaPipeFaceTracker(undefined, 'CPU'),
                video.play(),
            ])
            const { minX, maxX, minZ, maxZ } = catalog.bounds
            const at = (x, y, z) => ({
                x: minX + (maxX - minX) * x,
                y,
                z: minZ + (maxZ - minZ) * z,
            })
            const routes = {
                short: [
                    [at(0.7087, 90, 0.869), at(0.69, 112, 0.68)],
                    [at(0.54, 65, 0.48), at(0.5, 114, 0.41)],
                    [at(0.5, 96, 0.41), at(0.45, 100, 0.34)],
                    [at(0.464, 72, 0.35), at(0.454, 72, 0.35)],
                    [at(0.464, 102, 0.35), at(0.454, 102, 0.35)],
                ],
                long: [
                    [at(0.62, 108, 0.13), at(0.65, 90, 0.52)],
                    [at(0.88, 126, 0.34), at(0.605, 80, 0.56)],
                    [at(0.49, 131, 0.48), at(0.75, 110, 0.61)],
                    [at(0.34, 108, 0.45), at(0.67, 95, 0.51)],
                    [at(0.69, 98, 0.89), at(0.61, 83, 0.57)],
                    [at(0.71, 45, 0.67), at(0.67, 53, 0.42)],
                ],
            }
            const lerp = (a, b, amount) => ({
                x: a.x + (b.x - a.x) * amount,
                y: a.y + (b.y - a.y) * amount,
                z: a.z + (b.z - a.z) * amount,
            })
            const params = {
                short: fast ? 3_000 : 30_000,
                long: fast ? 4_000 : 60_000,
            }
            const warmup = fast ? 1_000 : 5_000
            let lastVideo = -1
            function draw(name, elapsed, time) {
                if (lastVideo !== video.currentTime) {
                    lastVideo = video.currentTime
                    hand.detectAll?.(video, time)
                    head.detect(video, time)
                }
                const path = routes[name]
                const along = elapsed * (path.length - 1)
                const index = Math.min(path.length - 2, Math.floor(along))
                const [from, look] = path[index]
                const [next, nextLook] = path[index + 1]
                const position = lerp(from, next, along - index)
                const target = lerp(look, nextLook, along - index)
                const yaw = Math.atan2(
                    target.x - position.x,
                    position.z - target.z,
                )
                const pitch = Math.atan2(
                    target.y - position.y,
                    Math.hypot(target.x - position.x, target.z - position.z),
                )
                const anchor = path[1][1]
                renderer.render({
                    position,
                    yaw,
                    pitch,
                    velocity: { x: 8, y: 0, z: -26 },
                    webs:
                        name === 'short' && elapsed < 0.59
                            ? [
                                  {
                                      anchor,
                                      side: 1,
                                      pulling: elapsed > 0.32,
                                      length: Math.hypot(
                                          anchor.x - position.x,
                                          anchor.y - position.y,
                                          anchor.z - position.z,
                                      ),
                                  },
                              ]
                            : [],
                    grip:
                        name === 'short' && elapsed > 0.75
                            ? {
                                  normal: { x: 1, y: 0, z: 0 },
                                  wallTop: 130,
                                  graceMs: 0,
                                  fistMs: 0,
                              }
                            : null,
                    started: true,
                })
            }
            const metrics = []
            const stills = []
            try {
                for (let trial = 0; trial < (captureOnly ? 0 : 3); trial++) {
                    const order = trial % 2 ? [...modes].reverse() : modes
                    for (const mode of order) {
                        if (mode === 'detailed') {
                            if ((await renderer.setVisual?.(mode)) !== true)
                                throw new Error('Detalhado indisponível.')
                        } else {
                            await renderer.setVisual?.(mode)
                        }
                        for (const name of Object.keys(routes)) {
                            const samples = await new Promise(
                                (resolve, reject) => {
                                    let start, previous
                                    const frames = []
                                    const frame = (time) => {
                                        start ??= time
                                        const elapsed = time - start
                                        try {
                                            draw(
                                                name,
                                                Math.min(
                                                    1,
                                                    Math.max(
                                                        0,
                                                        (elapsed - warmup) /
                                                            params[name],
                                                    ),
                                                ),
                                                time,
                                            )
                                        } catch (error) {
                                            reject(error)
                                            return
                                        }
                                        if (
                                            previous !== undefined &&
                                            elapsed > warmup
                                        )
                                            frames.push(time - previous)
                                        previous = time
                                        if (elapsed < warmup + params[name])
                                            requestAnimationFrame(frame)
                                        else resolve(frames)
                                    }
                                    requestAnimationFrame(frame)
                                },
                            )
                            const sorted = [...samples].sort((a, b) => a - b)
                            const percentile = (p) =>
                                sorted[Math.ceil(sorted.length * p) - 1]
                            metrics.push({
                                mode,
                                route: name,
                                trial: trial + 1,
                                // Menor que o canvas pedido quando o Detalhado baixou a resolução.
                                canvasWidth: canvas.width,
                                count: samples.length,
                                median: percentile(0.5),
                                p95: percentile(0.95),
                                longRate:
                                    samples.filter((time) => time > 33.3)
                                        .length / samples.length,
                                samples,
                            })
                        }
                    }
                }
                if (capture) {
                    for (const mode of modes) {
                        await renderer.setVisual?.(mode)
                        for (const [route, points] of Object.entries({
                            short: [0.12, 0.48, 0.9],
                            long: [0.04, 0.26, 0.48, 0.72, 0.96],
                        })) {
                            for (const [index, point] of points.entries()) {
                                cost.calls = cost.triangles = 0
                                draw(route, point, performance.now())
                                stills.push({
                                    name: `${mode}-${route}-${index + 1}.png`,
                                    ...cost,
                                    data: canvas.toDataURL('image/png'),
                                })
                            }
                        }
                    }
                }
                const probe = document
                    .createElement('canvas')
                    .getContext('webgl2')
                const debug = probe?.getExtension('WEBGL_debug_renderer_info')
                return {
                    renderer: debug
                        ? probe.getParameter(debug.UNMASKED_RENDERER_WEBGL)
                        : 'indisponível',
                    dpr: devicePixelRatio,
                    width: canvas.width,
                    height: canvas.height,
                    delegates: [hand.delegate, head.delegate],
                    camera: (() => {
                        const { width, height, frameRate } = stream
                            .getVideoTracks()[0]
                            .getSettings()
                        return {
                            width,
                            height,
                            frameRate,
                            synthetic: !realCamera,
                        }
                    })(),
                    params,
                    warmup,
                    routes,
                    metrics,
                    stills,
                }
            } finally {
                renderer.dispose()
                hand.close()
                head.close()
                for (const track of stream.getTracks()) track.stop()
            }
        },
        { modes, fast, capture: !!evidenceDirectory, captureOnly, realCamera },
    )
    if (shaderErrors.length) throw new Error(shaderErrors.join('\n'))
    const { stills, ...metrics } = report
    metrics.stills = stills.map(({ data, ...still }) => still)
    if (evidenceDirectory) {
        await mkdir(evidenceDirectory, { recursive: true })
        for (const { name, data } of stills)
            await writeFile(
                join(evidenceDirectory, name),
                Buffer.from(data.split(',')[1], 'base64'),
            )
    }
    const result = JSON.stringify({ browser: browser.version(), ...metrics })
    if (output && !output.startsWith('--'))
        await writeFile(output, result + '\n')
    console.log(
        JSON.stringify([
            ...report.metrics.map(({ samples, ...metric }) => metric),
            ...metrics.stills,
        ]),
    )
} finally {
    await browser?.close()
    await server.close()
}
