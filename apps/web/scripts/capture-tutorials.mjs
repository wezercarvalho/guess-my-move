/**
 * Gera as imagens e os GIFs de tutorial do README a partir do próprio app (opcional, não é gate).
 *
 * O servidor de desenvolvimento troca o `@mediapipe/tasks-vision` pelo runtime de
 * `src/tutorials/`: os detectores leem um roteiro de mãos sintéticas, o jogo reage de verdade
 * (pinça, mira, física, teia) e a mesma mão é desenhada por cima da página. A câmera é um
 * vídeo falso escuro do Chromium; nenhuma câmera real, rosto ou imagem de pessoa é usado.
 *
 * Requisitos externos: Playwright (`GMM_PLAYWRIGHT_PATH`, opcional `GMM_CHROMIUM_PATH`) e
 * Python 3 com Pillow (`GMM_PYTHON`, padrão `python3`) para montar os GIFs.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const playwright = process.env.GMM_PLAYWRIGHT_PATH
if (!playwright) throw new Error('Defina GMM_PLAYWRIGHT_PATH para a instalação externa de Playwright.')
const { chromium } = createRequire(import.meta.url)(playwright)
const python = process.env.GMM_PYTHON ?? 'python3'

const webRoot = fileURLToPath(new URL('../', import.meta.url))
const output = resolve(webRoot, '../../docs/assets/tutorials')
const runtime = resolve(webRoot, 'src/tutorials/tutorialRuntime.ts')
const encoder = fileURLToPath(new URL('./encode-tutorial-media.py', import.meta.url))
const only = process.argv.slice(2)

const VIEWPORT = { width: 1280, height: 800 }

/** Vídeo Y4M de um quadro grafite: a prévia da câmera fica escura, sem o padrão de teste. */
function darkVideo(width = 640, height = 480) {
    const header = Buffer.from(`YUV4MPEG2 W${width} H${height} F30:1 Ip A1:1 C420jpeg\nFRAME\n`)
    const luma = Buffer.alloc(width * height, 30)
    const chroma = Buffer.alloc((width / 2) * (height / 2) * 2, 128)
    return Buffer.concat([header, luma, chroma])
}

const play = (page, scene, target) =>
    page.evaluate(
        ([scene, target]) => import('/src/tutorials/tutorialRuntime.ts').then((m) => m.play(scene, target)),
        [scene, target],
    )

/** Grava a página pelo screencast do Chromium, com o horário de cada quadro. */
async function record(page, run) {
    const session = await page.context().newCDPSession(page)
    const frames = []
    session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
        frames.push({ at: metadata.timestamp * 1000, data: Buffer.from(data, 'base64') })
        session.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    })
    await session.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
    try {
        await run()
    } finally {
        await session.send('Page.stopScreencast')
        await session.detach()
    }
    return frames
}

/**
 * Reamostra os quadros a cada `delay` ms (o GIF guarda centésimos de segundo): cada instante
 * usa o último quadro já pintado.
 */
function resample(frames, delay) {
    if (frames.length === 0) throw new Error('O screencast não produziu quadros.')
    const start = frames[0].at
    const end = frames.at(-1).at
    const picked = []
    let index = 0
    for (let at = start; at <= end; at += delay) {
        while (index + 1 < frames.length && frames[index + 1].at <= at) index++
        picked.push(frames[index].data)
    }
    return picked
}

/** Grava o arquivo final pelo Pillow; `job` traz quadros, recorte, largura, intervalo e cores. */
async function encode(page, job) {
    const work = await mkdtemp(join(tmpdir(), 'gmm-tutorial-'))
    try {
        const paths = []
        for (const [i, frame] of job.frames.entries()) {
            const path = join(work, `${String(i).padStart(4, '0')}.png`)
            await writeFile(path, frame)
            paths.push(path)
        }
        const manifest = join(work, 'manifest.json')
        await writeFile(manifest, JSON.stringify({ colors: 255, ...job, frames: paths, viewport: page.viewportSize() }))
        const result = spawnSync(python, ['-I', encoder, manifest], { stdio: 'inherit' })
        if (result.status !== 0) throw new Error(`Falha ao gerar ${job.output} (Python com Pillow).`)
    } finally {
        await rm(work, { recursive: true, force: true })
    }
}

/** Região da página que entra no GIF, em pixels CSS: a união das caixas dos seletores. */
async function boxOf(page, ...selectors) {
    const boxes = []
    for (const selector of selectors) {
        const box = await page.locator(selector).first().boundingBox()
        if (!box) throw new Error(`Região não encontrada: ${selector}`)
        boxes.push(box)
    }
    const left = Math.min(...boxes.map((box) => box.x))
    const top = Math.min(...boxes.map((box) => box.y))
    const right = Math.max(...boxes.map((box) => box.x + box.width))
    const bottom = Math.max(...boxes.map((box) => box.y + box.height))
    return [left, top, right - left, bottom - top].map(Math.round)
}

const tutorials = {
    async menu(page, origin) {
        await page.goto(`${origin}/`)
        await page.getByRole('heading', { level: 1 }).waitFor()
        await page.waitForTimeout(800)
        await encode(page, {
            output: join(output, 'menu.png'),
            frames: [await page.screenshot()],
            crop: [0, 0, VIEWPORT.width, VIEWPORT.height],
            width: 960,
        })
    },
    async bolita(page, origin) {
        // Estreita: no campo expandido, o aviso da vez fica junto do campo.
        await page.setViewportSize({ width: 900, height: 760 })
        await page.goto(`${origin}/marbles.html`)
        await page.getByRole('radio', { name: 'Detalhado', exact: true }).check()
        await page.getByRole('button', { name: 'Ativar câmera', exact: true }).click()
        await page.getByRole('button', { name: 'Começar partida', exact: true }).click()
        await page.getByRole('button', { name: 'Expandir campo', exact: true }).click()
        await page.getByText('Sua vez', { exact: true }).waitFor()
        await page.waitForTimeout(1200)
        // O roteiro só vale se o jogo de fato registrar o acerto durante a gravação.
        const frames = await record(page, () =>
            Promise.all([
                play(page, 'bolitaPinch', '.marbles-field'),
                page.getByText(/Rodada: Venceu/).waitFor({ timeout: 8000 }),
            ]),
        )
        await encode(page, {
            output: join(output, 'bolita-pinca.gif'),
            frames: resample(frames, 70),
            delay: 70,
            crop: await boxOf(page, '.marbles-field-status', '.marbles-field'),
            width: 600,
        })
    },
    async teia(page, origin) {
        await page.goto(`${origin}/swing.html`)
        await page.getByRole('button', { name: 'Abrir Viajante', exact: true }).click()
        await page.getByRole('button', { name: /^Viajar por / }).click()
        await page.getByRole('radio', { name: 'Detalhado', exact: true }).check()
        await page.getByRole('button', { name: 'Ativar câmera', exact: true }).click()
        await page.getByText(/Rosto não encontrado|Centralize o rosto/).first().waitFor()
        await play(page, 'teiaCalibration', 'body')
        await page.getByRole('button', { name: 'Entrar na cidade', exact: true }).click()
        await page.locator('.swing-scene').waitFor()
        await page.waitForTimeout(2500)
        // As duas teias precisam aparecer no HUD do jogo durante a gravação.
        const hud = (side) =>
            page.waitForFunction((side) => document.querySelector('[data-testid="hud-web"]')?.textContent === side, side, {
                timeout: 6000,
            })
        const frames = await record(page, () =>
            Promise.all([play(page, 'teiaWeb', '.swing-scene'), hud('esquerda').then(() => hud('direita'))]),
        )
        // A cidade inteira se move a cada quadro: menos quadros, largura e cores seguram o tamanho.
        await encode(page, {
            output: join(output, 'teia-urbana-teia.gif'),
            frames: resample(frames, 100),
            delay: 100,
            crop: await boxOf(page, '.swing-scene'),
            width: 540,
            colors: 128,
        })
    },
}

const server = await createServer({
    root: webRoot,
    logLevel: 'warn',
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
    resolve: { alias: { '@mediapipe/tasks-vision': runtime } },
    optimizeDeps: { exclude: ['@mediapipe/tasks-vision'] },
})
await server.listen()
const origin = server.resolvedUrls.local[0].replace(/\/$/, '')
const work = await mkdtemp(join(tmpdir(), 'gmm-camera-'))
let browser
try {
    const video = join(work, 'dark.y4m')
    await writeFile(video, darkVideo())
    await mkdir(output, { recursive: true })
    browser = await chromium.launch({
        ...(process.env.GMM_CHROMIUM_PATH ? { executablePath: process.env.GMM_CHROMIUM_PATH } : {}),
        args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            `--use-file-for-fake-video-capture=${video}`,
            '--enable-unsafe-swiftshader',
        ],
    })
    for (const [name, capture] of Object.entries(tutorials)) {
        if (only.length > 0 && !only.includes(name)) continue
        const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, permissions: ['camera'] })
        context.setDefaultTimeout(30000)
        const page = await context.newPage()
        page.on('pageerror', (error) => console.error(`[${name}]`, error.message))
        await capture(page, origin)
        await context.close()
        console.log(`Tutorial gerado: ${name}`)
    }
} finally {
    await browser?.close()
    await server.close()
    await rm(work, { recursive: true, force: true })
}
