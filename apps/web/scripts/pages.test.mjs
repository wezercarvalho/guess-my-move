import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (name) => readFileSync(join(webRoot, name), 'utf8')

test('index.html carrega o menu', () => {
    assert.match(read('index.html'), /\/src\/home\/main\.tsx/)
})

test('cards.html carrega o jogo de cartas e volta ao menu', () => {
    const page = read('cards.html')
    assert.match(page, /\/src\/main\.tsx/)
    assert.match(page, /href="\.\/"/)
})

test('marbles.html carrega Bolita e volta ao menu', () => {
    const page = read('marbles.html')
    assert.match(page, /<title>Bolita<\/title>/)
    assert.match(page, /\/src\/marbles\/main\.tsx/)
    assert.match(read('src/marbles/main.tsx'), /<SiteHeader homeHref="\.\/" \/>/)
})

test('swing.html carrega Teia Urbana e volta ao menu', () => {
    const page = read('swing.html')
    assert.match(page, /<title>Teia Urbana<\/title>/)
    assert.match(page, /\/src\/swing\/main\.tsx/)
    assert.match(read('src/swing/main.tsx'), /<SiteHeader homeHref="\.\/" \/>/)
})

test('guitar.html carrega o Violão no Ar e volta ao menu', () => {
    const page = read('guitar.html')
    assert.match(page, /\/src\/guitar\/main\.tsx/)
    assert.match(page, /href="\.\/"/)
})

test('as páginas usam uma política comum de conexões em produção e em preview', () => {
    const nginx = readFileSync(join(webRoot, '../../deploy/nginx.conf'), 'utf8')
    const vite = read('vite.config.ts')
    assert.match(nginx, /map \$sent_http_content_type \$html_connection_policy/)
    assert.match(nginx, /connect-src 'self'/)
    assert.match(nginx, /add_header Content-Security-Policy \$html_connection_policy always;/)
    assert.match(vite, /'Content-Security-Policy': "connect-src 'self'"/)
    for (const entry of ['index', 'marbles', 'cards', 'swing', 'guitar', 'third-party']) {
        assert.doesNotMatch(read(entry + '.html'), /http-equiv="Content-Security-Policy"/i)
    }
})

test('a página de atribuições usa o tema local e mantém os avisos do build acessíveis', () => {
    const page = read('third-party.html')
    assert.match(page, /rel="stylesheet" href="\/src\/third-party\.css"/)
    assert.match(page, /src="\/src\/shared\/faviconMotion\.ts"/)
    assert.match(page, /src="\/brand\/guess-my-move-mark\.png"/)
    assert.match(page, /href="licenses\/index\.json"/)
    assert.match(page, /href="licenses\/mediapipe-1\.1\.1-LICENSE\.txt"/)
    assert.match(page, /href="swing\/LICENSE\.txt"/)
    assert.match(
        page,
        /href="index\.html"\s*>\s*<span aria-hidden="true">←<\/span>\s*Voltar ao menu/,
    )
})

test('a página de atribuições mantém o mesmo HTML em prefixos de release diferentes', async () => {
    const { build, loadConfigFromFile } = await import('vite')
    const { config } = await loadConfigFromFile(
        { command: 'build', mode: 'production' },
        join(webRoot, 'vite.config.ts'),
    )
    const pages = []
    for (const revision of ['a'.repeat(40), 'b'.repeat(40)]) {
        const { output } = await build({
            configFile: false,
            root: webRoot,
            base: `/_releases/${revision}/`,
            experimental: config.experimental,
            logLevel: 'silent',
            build: {
                write: false,
                rollupOptions: { input: join(webRoot, 'third-party.html') },
            },
        })
        const page = output.find(
            (asset) => asset.fileName === 'third-party.html',
        ).source
        assert.match(page, /href="\.\/favicon\.ico"/)
        assert.match(page, /src="\.\/brand\/guess-my-move-mark\.png"/)
        assert.match(
            page,
            /srcset="(?:\.\/)?brand\/guess-my-move-mark-home\.gif"/,
        )
        assert.match(page, /src="\.\/assets\/[^"]+\.js"/)
        assert.match(page, /href="\.\/assets\/[^"]+\.css"/)
        pages.push(page)
    }
    assert.equal(pages[0], pages[1])
})

test('todas as páginas usam o favicon local do Guess My Move', () => {
    const pages = [
        'index.html',
        'cards.html',
        'marbles.html',
        'swing.html',
        'guitar.html',
        'third-party.html',
    ]
    for (const page of pages) {
        assert.match(read(page), /rel="icon" href="\/favicon\.ico"/, page)
    }
    const icon = readFileSync(join(webRoot, 'public', 'favicon.ico'))
    assert.equal(icon.readUInt16LE(2), 1)
})

test('o Vite tem uma entrada para cada página', () => {
    const config = read('vite.config.ts')
    assert.match(config, /main: 'index\.html'/)
    assert.match(config, /cards: 'cards\.html'/)
    assert.match(config, /marbles: 'marbles\.html'/)
    assert.match(config, /swing: 'swing\.html'/)
    assert.match(config, /guitar: 'guitar\.html'/)
    assert.match(config, /attributions: 'third-party\.html'/)
})
