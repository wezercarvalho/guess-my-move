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

test('marbles.html carrega o bete e volta ao menu', () => {
    const page = read('marbles.html')
    assert.match(page, /\/src\/marbles\/main\.tsx/)
    assert.match(page, /href="\.\/"/)
})

test('swing.html carrega o Arranha-Teia e volta ao menu', () => {
    const page = read('swing.html')
    assert.match(page, /\/src\/swing\/main\.tsx/)
    assert.match(page, /href="\.\/"/)
})

test('guitar.html carrega o Violão no Ar e volta ao menu', () => {
    const page = read('guitar.html')
    assert.match(page, /\/src\/guitar\/main\.tsx/)
    assert.match(page, /href="\.\/"/)
})

test('Violão bloqueia conexões de terceiros antes de carregar o detector', () => {
    const page = read('guitar.html')
    const policy = page.indexOf('http-equiv="Content-Security-Policy"')
    assert.ok(policy >= 0 && policy < page.indexOf('<script'))
    assert.match(page, /content="connect-src 'self'"/)
})

test('a página de atribuições usa o tema local e mantém os avisos do build acessíveis', () => {
    const page = read('third-party.html')
    assert.match(page, /rel="stylesheet" href="\/src\/third-party\.css"/)
    assert.match(page, /href="licenses\/index\.json"/)
    assert.match(page, /href="licenses\/mediapipe-1\.1\.1-LICENSE\.txt"/)
    assert.match(page, /href="swing\/LICENSE\.txt"/)
    assert.match(page, /href="index\.html"\s*>Voltar ao menu/)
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
