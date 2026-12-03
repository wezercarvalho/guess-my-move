const assert = require('node:assert/strict')
const { readFileSync, writeFileSync } = require('node:fs')
const { chromium } = require(process.env.BOLITA_PLAYWRIGHT || 'playwright')
const fixture = process.argv[2]
const output = process.argv[3]
const site =
    process.env.BOLITA_ORIGIN || 'https://guess-my-move.intersectlogic.com'
const expected =
    process.env.BOLITA_REVISION || 'a580e58490167039b754538471fde2755acb1426'
const image =
    'data:image/jpeg;base64,' + readFileSync(fixture).toString('base64')
const desktop = { width: 1440, height: 900 }

function statistics(values) {
    assert.ok(values.length > 0)
    const sorted = [...values].sort((a, b) => a - b)
    return {
        count: values.length,
        medianMs: +sorted[Math.ceil(sorted.length / 2) - 1].toFixed(1),
        p95Ms: +sorted[Math.ceil(sorted.length * 0.95) - 1].toFixed(1),
    }
}

async function trial(browser, theme, pair) {
    const host = await browser.newPage({ viewport: desktop })
    const guest = await browser.newPage({ viewport: desktop })
    const errors = []
    host.on('pageerror', (error) => errors.push(error.message))
    try {
        await host.addInitScript(
            ({ image }) => {
                const originalSend = WebSocket.prototype.send
                WebSocket.prototype.send = function (data) {
                    if (this.url.includes('/socket.io/'))
                        window.bolitaSocket = this
                    return originalSend.call(this, data)
                }
                const trace = (window.bolitaTrace = {
                    cursor: null,
                    pending: null,
                    cursorMs: [],
                    cursorDraws: 0,
                    frames: [],
                    renderMs: [],
                    measuring: false,
                })
                let offset = 0
                const originalArc = CanvasRenderingContext2D.prototype.arc
                CanvasRenderingContext2D.prototype.arc = function (
                    x,
                    y,
                    radius,
                    ...args
                ) {
                    if (
                        (radius === 11 || radius === 9) &&
                        this.canvas.matches('canvas.marbles-field')
                    ) {
                        trace.cursor = x
                        trace.cursorDraws++
                        const pending = trace.pending
                        if (pending && Math.abs(x - pending.x) >= 18) {
                            trace.cursorMs.push(performance.now() - pending.at)
                            trace.pending = null
                        }
                    }
                    return originalArc.call(this, x, y, radius, ...args)
                }
                const clear = CanvasRenderingContext2D.prototype.clearRect
                let renderStarted = 0
                CanvasRenderingContext2D.prototype.clearRect = function (
                    ...args
                ) {
                    if (
                        trace.measuring &&
                        this.canvas.matches('canvas.marbles-field')
                    )
                        renderStarted = performance.now()
                    return clear.apply(this, args)
                }
                const transform = CanvasRenderingContext2D.prototype.strokeRect
                CanvasRenderingContext2D.prototype.strokeRect = function (
                    ...args
                ) {
                    if (
                        renderStarted > 0 &&
                        this.canvas.matches('canvas.marbles-field')
                    ) {
                        const started = renderStarted
                        renderStarted = 0
                        // Microtarefa após a pilha síncrona que desenha este quadro.
                        queueMicrotask(() =>
                            trace.renderMs.push(performance.now() - started),
                        )
                    }
                    return transform.apply(this, args)
                }
                navigator.mediaDevices.getUserMedia = async () => {
                    const source = new Image()
                    source.src = image
                    await source.decode()
                    const input = document.createElement('canvas')
                    input.width = 640
                    input.height = 480
                    const ctx = input.getContext('2d')
                    const paint = () => {
                        ctx.fillStyle = '#ddd'
                        ctx.fillRect(0, 0, 640, 480)
                        ctx.drawImage(source, 155 + offset, 45, 320, 340)
                    }
                    paint()
                    const stream = input.captureStream(24)
                    setInterval(paint, 1000 / 24)
                    window.bolitaShift = () => {
                        trace.pending = {
                            x: trace.cursor,
                            at: performance.now(),
                        }
                        offset = offset === 0 ? 70 : 0
                        paint()
                    }
                    return stream
                }
                window.bolitaMeasure = (ms) =>
                    new Promise((resolve) => {
                        let start, previous
                        trace.frames = []
                        trace.renderMs = []
                        trace.measuring = true
                        function frame(now) {
                            start ??= now
                            if (previous !== undefined)
                                trace.frames.push(now - previous)
                            previous = now
                            if (now - start < ms)
                                return requestAnimationFrame(frame)
                            trace.measuring = false
                            return resolve({
                                raf: trace.frames,
                                render: trace.renderMs,
                            })
                        }
                        requestAnimationFrame(frame)
                    })
            },
            { image },
        )
        const launch = Date.now()
        for (const [page, name] of [
            [host, 'Lia'],
            [guest, 'Duda'],
        ]) {
            await page.goto(site + '/marbles.html?delegate=cpu')
            await page
                .getByRole('radio', { name: 'Online', exact: true })
                .check()
            await page.getByLabel('Seu apelido').fill(name)
        }
        if (theme === 'Detalhado') {
            await host
                .getByRole('radio', { name: 'Detalhado', exact: true })
                .check()
            await host
                .getByRole('radio', { name: 'Olho de gato', exact: true })
                .check()
        }
        await host.getByRole('radio', { name: /Triângulo/i }).check()
        await host
            .getByRole('button', { name: 'Criar sala', exact: true })
            .click()
        const code = host.locator('.marbles-room-invite strong')
        await code.waitFor()
        await guest.getByLabel('Código da sala').fill(await code.textContent())
        await guest.getByLabel('Código da sala').press('Enter')
        await guest.getByText('Você é a pessoa convidada.').waitFor()
        await host.getByRole('button', { name: 'Estou pronto' }).click()
        await guest.getByRole('button', { name: 'Estou pronto' }).click()
        await host.bringToFront()
        await host
            .locator(
                '.marbles-player-marker[data-active=true][data-side=own] .marbles-player-marker__triangle',
            )
            .waitFor()
        const cameraStart = Date.now()
        await host
            .getByRole('button', { name: 'Ativar câmera', exact: true })
            .click()
        await host.getByTestId('camera-active-indicator').waitFor()
        await host.waitForFunction(
            () => window.bolitaTrace.cursorDraws >= 2,
            {},
            { timeout: 25000 },
        )
        const firstCursorMs = Date.now() - cameraStart
        const interactiveMs = Date.now() - launch

        const aimMeasurement = host.evaluate(() => window.bolitaMeasure(4700))
        for (let i = 0; i < 6; i++) {
            await host.evaluate(() => window.bolitaShift())
            await host.waitForFunction(
                (i) => window.bolitaTrace.cursorMs.length > i,
                i,
                { timeout: 3000 },
            )
            await host.waitForTimeout(240)
        }
        const aim = await aimMeasurement
        const cursorMs = await host.evaluate(() => window.bolitaTrace.cursorMs)
        const shotMeasurement = host.evaluate(() => {
            const measurement = window.bolitaMeasure(3200)
            window.bolitaSocket.send(
                '42' +
                    JSON.stringify([
                        'match:shot',
                        { seq: 1, velocity: { x: 1050, y: 0 } },
                    ]),
            )
            return measurement
        })
        await host
            .getByTestId('turn')
            .filter({ hasText: /em movimento/ })
            .waitFor({ timeout: 8000 })
        const shot = await shotMeasurement
        const bytes = await host.evaluate(() =>
            performance
                .getEntriesByType('resource')
                .filter((e) =>
                    /\/(ground|glass|milk|cat-eye|iron)-[\w-]+\.webp$/.test(
                        e.name,
                    ),
                )
                .reduce((acc, e) => acc + e.encodedBodySize, 0),
        )
        assert.equal(bytes, theme === 'Clássico' ? 0 : 152496)
        assert.deepEqual(errors, [])
        await host.getByRole('button', { name: 'Sair da sala' }).click()
        const row = {
            pair,
            theme,
            firstCursorMs,
            interactiveMs,
            bytes,
            cursorMs,
            aim,
            shot,
        }
        console.log(
            JSON.stringify({
                pair,
                theme,
                firstCursorMs,
                interactiveMs,
                bytes,
                cursor: statistics(cursorMs),
                aim: statistics(aim.raf),
                shot: statistics(shot.raf),
                shotRender: statistics(shot.render),
            }),
        )
        return row
    } finally {
        await host.close()
        await guest.close()
    }
}

async function run() {
    const response = await fetch(site + '/marbles.html')
    assert.equal(response.status, 200)
    assert.ok(
        (await response.text()).includes(
            '/_releases/' + expected + '/assets/marbles-',
        ),
    )
    const browser = await chromium.launch({
        executablePath: process.env.BOLITA_CHROMIUM,
        args: [
            '--no-sandbox',
            '--disable-gpu',
            '--disable-background-timer-throttling',
            '--disable-renderer-backgrounding',
        ],
    })
    try {
        const raw = []
        const orders = [
            ['Clássico', 'Detalhado'],
            ['Detalhado', 'Clássico'],
            ['Clássico', 'Detalhado'],
        ]
        for (const [pair, order] of orders.entries()) {
            for (const theme of order)
                raw.push(await trial(browser, theme, pair + 1))
        }
        writeFileSync(
            output,
            JSON.stringify(
                {
                    revision: expected,
                    browser: await browser.version(),
                    desktop,
                    delegate: 'CPU',
                    raw,
                },
                null,
                2,
            ) + '\n',
        )
    } finally {
        await browser.close()
    }
}

run().catch((error) => {
    console.error(error)
    process.exitCode = 1
})
