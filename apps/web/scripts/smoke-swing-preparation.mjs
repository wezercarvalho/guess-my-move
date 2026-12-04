// Browser integration on the built app. No physical camera or recorded landmarks.
import assert from 'node:assert/strict'
import { createServer, request as proxyRequest } from 'node:http'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
if (!process.env.GMM_PLAYWRIGHT_PATH) throw new Error('Defina GMM_PLAYWRIGHT_PATH para a instalação externa de Playwright.')
const { chromium } = createRequire(import.meta.url)(process.env.GMM_PLAYWRIGHT_PATH)
const root=resolve(import.meta.dirname,'../../..'), publicRoot=resolve(root,'apps/web/dist')
let apiOrigin,app,browser
const frontend=createServer(async(req,res)=>{
    if((req.url??'').startsWith('/socket.io/')||(req.url??'').startsWith('/api/')){
        const upstream=proxyRequest(new URL(req.url,apiOrigin),{method:req.method,headers:req.headers},incoming=>{res.writeHead(incoming.statusCode,incoming.headers);incoming.pipe(res)})
        upstream.on('error',()=>res.writeHead(502).end());req.pipe(upstream);return
    }
    try {
        const file=resolve(publicRoot,decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html')
        if(!file.startsWith(publicRoot+sep)){res.writeHead(404).end();return}
        const body=await readFile(file)
        res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.woff2':'font/woff2'})[extname(file)]??'application/octet-stream'});res.end(body)
    }catch{res.writeHead(404).end()}
})
frontend.on('upgrade',(req,socket,head)=>{
    const upstream=proxyRequest(new URL(req.url,apiOrigin),{headers:req.headers})
    upstream.on('upgrade',(response,remote,remoteHead)=>{
        socket.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(response.headers).map(([k,v])=>`${k}: ${v}`).join('\r\n')}\r\n\r\n`)
        if(head.length)remote.write(head);if(remoteHead.length)socket.write(remoteHead)
        remote.on('error',()=>socket.destroy());socket.on('error',()=>remote.destroy())
        socket.pipe(remote).pipe(socket)
    });upstream.on('error',()=>socket.destroy());upstream.end()
})
const errors=[]
try{
    await new Promise(resolve=>frontend.listen(0,'127.0.0.1',resolve))
    const origin=`http://127.0.0.1:${frontend.address().port}`
    process.env.ALLOWED_ORIGINS=origin;process.env.OBSERVE_ENABLED='false'
    const {createServerApp}=await import(pathToFileURL(resolve(root,'apps/server/dist/app.setup.js')).href)
    app=await createServerApp({logger:false});await app.listen(0,'127.0.0.1');apiOrigin=`http://127.0.0.1:${app.getHttpServer().address().port}`
    browser=await chromium.launch({headless:true,...(process.env.GMM_CHROMIUM_PATH?{executablePath:process.env.GMM_CHROMIUM_PATH}:{}),args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']})
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['camera'] })
    context.setDefaultTimeout(60000)
    const trackedPage = async () => {
        const page = await context.newPage()
        page.on('pageerror', error => errors.push(error.message))
        page.on('console', msg => {
            if (msg.type() === 'error' && /WebGLProgram|VALIDATE_STATUS|Shader Error/.test(msg.text())) errors.push(msg.text())
        })
        return page
    }
    const prepareWithKeyboard = async (page) => {
        await page.bringToFront()
        for (const name of ['Usar teclado', 'Iniciar com teclado']) {
            const button = page.getByRole('button', { name, exact: true })
            await button.waitFor({ state: 'visible' })
            await button.evaluate(element => element.click())
        }
    }
    const cameraButton = (page) => page.getByRole('button', { name: 'Ativar câmera', exact: true })
    const page = await trackedPage()
    const lookRequests = []
    page.on('request', request => {
        if (/blueHourDetail[-.]/.test(request.url())) lookRequests.push(request.url())
    })
    const visual = (client, name) => client.getByRole('radio', { name, exact: true })
    const applied = (client, name) => client.locator(`.swing-screen[data-visual="${name}"]`).waitFor()
    const setVisual = async (client, label, name) => {
        const radio = visual(client, label)
        await radio.evaluate(input => { if (!input.checked) input.click() })
        assert.equal(await radio.isChecked(), true)
        await applied(client, name)
    }
    await page.goto(`${origin}/swing.html?mode=training&delegate=CPU`)
    await page.getByRole('heading', { name: 'Escolha o modo', exact: true }).waitFor()
    assert.equal(await page.getByRole('heading', { name: 'Treino', exact: true }).count(), 0)
    await page.waitForURL(url => !url.searchParams.has('mode'))
    await page.getByRole('button', { name: 'Abrir Viajante', exact: true }).click()
    const cityButtons = page.getByRole('button', { name: /^Viajar por / })
    assert.deepEqual(await cityButtons.allTextContents(), ['Viajar por Midtown Manhattan'])
    await cityButtons.click()
    await page.waitForURL(url => url.searchParams.get('city') === 'midtown')
    await cameraButton(page).waitFor()
    assert.match(await page.getByTestId('web-counter').textContent(), /Teias: 0/)
    await page.keyboard.press('Space')
    assert.match(await page.getByTestId('web-counter').textContent(), /Teias: 0/)
    assert.equal(await page.getByText(/controle ocular/i).count(), 0)
    assert.equal(await page.getByText(/faça um positivo/i).count(), 0)
    for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 1280, height: 800 }]) {
        await page.setViewportSize(viewport)
        const box = await cameraButton(page).boundingBox()
        assert.ok(box && box.y >= 0 && box.y + box.height <= viewport.height, JSON.stringify({ viewport, box }))
    }
    await applied(page, 'classic')
    assert.equal(lookRequests.length, 0)
    await cameraButton(page).click()
    const video = page.getByTestId('camera-preview')
    await page.getByRole('button', { name: 'Parar câmera', exact: true }).waitFor()
    await page.getByText(/Rosto não encontrado/).waitFor({ timeout: 60000 })
    const [cue, preview] = await Promise.all([page.locator('.swing-calibration-copy').boundingBox(), video.boundingBox()])
    assert.ok(cue && preview && cue.y + cue.height < preview.y)
    assert.ok(Math.abs(cue.x + cue.width / 2 - preview.x - preview.width / 2) < 2)
    if (process.env.GMM_SCREENSHOT_PATH) await page.screenshot({ path: process.env.GMM_SCREENSHOT_PATH })
    const persistentVideo = await video.elementHandle()
    await prepareWithKeyboard(page)
    await page.getByRole('heading', { name: 'Teia Urbana', exact: true }).waitFor()
    assert.equal(await persistentVideo.evaluate(element => element.isConnected), true)
    assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'CANVAS')
    await page.keyboard.down('Space')
    await page.waitForFunction(() => document.querySelector('[data-testid="web-counter"]')?.textContent === 'Teias: 1')
    const scene = page.locator('.swing-scene')
    const originalScene = await scene.elementHandle()
    await setVisual(page, 'Detalhado', 'detailed')
    assert.equal(await originalScene.evaluate(element => element.isConnected), true)
    assert.equal(await persistentVideo.evaluate(element => element.isConnected), true)
    assert.equal(await page.getByTestId('hud-web').textContent(), 'centro')
    await scene.focus()
    await page.keyboard.up('Space')
    await setVisual(page, 'Clássico', 'classic')
    await setVisual(page, 'Detalhado', 'detailed')
    assert.equal(lookRequests.length, 1)
    assert.equal(await page.evaluate(() => localStorage.getItem('gmm.swing.visual')), 'detailed')
    await setVisual(page, 'Clássico', 'classic')

    const guest = await trackedPage()
    await Promise.all([page, guest].map(client => client.setViewportSize({ width: 800, height: 620 })))
    for (const [client, name] of [[page, 'Pessoa A'], [guest, 'Pessoa B']]) {
        await client.goto(`${origin}/swing.html`)
        await client.getByRole('button', { name: 'Abrir cooperativo online', exact: true }).click()
        const createPanel = client.getByRole('region', { name: 'Criar uma sala' })
        await createPanel.getByText('Midtown Manhattan', { exact: true }).waitFor()
        assert.equal(await createPanel.getByRole('combobox').count(), 0)
        await client.getByLabel('Seu apelido').fill(name)
    }
    await page.getByRole('button', { name: 'Criar sala', exact: true }).click()
    const heading = page.getByRole('heading', { name: /Sala [A-Z0-9]{6}/ })
    const code = (await heading.textContent()).match(/Sala ([A-Z0-9]{6})/)[1]
    await guest.getByLabel('Código da sala').fill(code)
    await guest.getByRole('button', { name: 'Entrar na sala', exact: true }).click()
    await guest.getByText('Pessoa B (você)', { exact: true }).waitFor()
    const roomVideo = await page.getByTestId('camera-preview').elementHandle()
    await prepareWithKeyboard(page)
    await page.getByText('Pronto', { exact: true }).waitFor()
    await prepareWithKeyboard(guest)
    await guest.waitForFunction(() => {
        if (document.body.textContent.includes('Coletem juntos')) return true
        return Array.from(document.querySelectorAll('button')).some(button =>
            ['Estou pronto', 'Ainda não estou pronto'].includes(button.textContent.trim()) && !button.disabled)
    })
    await guest.evaluate(() => {
        const unconfirmed = Array.from(document.querySelectorAll('button')).find(button =>
            button.textContent.trim() === 'Estou pronto' && !button.disabled)
        unconfirmed?.click()
    })
    await page.getByText(/Coletem juntos/).first().waitFor()
    await guest.getByText(/Coletem juntos/).first().waitFor()
    await page.getByText(/Midtown Manhattan · Nova York/).waitFor()
    await guest.getByText(/Midtown Manhattan · Nova York/).waitFor()
    assert.equal(await roomVideo.evaluate(element => element.isConnected), true)
    await page.bringToFront()
    await setVisual(page, 'Detalhado', 'detailed')
    await applied(guest, 'classic')
    await page.getByText(/Coletem juntos/).first().waitFor()
    await guest.getByText(/Coletem juntos/).first().waitFor()
    assert.equal(await roomVideo.evaluate(element => element.isConnected), true)
    assert.deepEqual(errors, [])
    const report = {
        result: 'PASS',
        browser: browser.version(),
        scenarios: ['retired Training entry and Midtown-only Traveler', 'activation above the fold', 'aligned instruction and camera', 'MediaPipe with synthetic camera', 'keyboard start', 'classic lazy resources and detailed switch with active rope', 'two-client cooperative with persistent camera and individual visual'],
        limitations: ['software WebGL', 'loopback only', 'no physical camera or gesture accuracy measurement'],
    }
    if (process.argv[2]) await writeFile(resolve(process.argv[2]), JSON.stringify(report, null, 2) + '\n')
    console.log(JSON.stringify(report))
    await context.close()
}catch(error){
    console.error(error)
    console.error('Browser errors:',errors)
    for(const context of browser?.contexts()??[])for(const page of context.pages())console.error('Visible page:',(await page.locator('body').innerText()).slice(0,2000))
    throw error
}finally{await browser?.close();await app?.close();frontend.closeAllConnections();await new Promise(resolve=>frontend.close(resolve))}
