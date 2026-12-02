/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Pacotes workspace: `source` aponta para o código-fonte (sem build prévio).
const revision = process.env.VITE_RELEASE_SHA
if (revision && !/^[0-9a-f]{40}$/.test(revision))
    throw new Error('VITE_RELEASE_SHA inválido')

const connectionHeaders = { 'Content-Security-Policy': "connect-src 'self'" }

export default defineConfig({
    base: revision ? `/_releases/${revision}/` : '/',
    plugins: [react()],
    resolve: { conditions: ['source'] },
    experimental: {
        // O hash aprovado dos avisos depende do conteúdo, não do prefixo da release.
        renderBuiltUrl(filename, { hostId, hostType }) {
            if (hostType === 'html' && hostId === 'third-party.html') {
                return `./${filename}`
            }
            if (
                (hostType === 'css' && filename.endsWith('.woff2')) ||
                (hostType === 'js' &&
                    filename.startsWith('assets/favicon-frames-'))
            ) {
                return { relative: true }
            }
            return undefined
        },
    },
    preview: { headers: connectionHeaders },
    server: {
        headers: connectionHeaders,
        proxy: {
            '/socket.io': { target: 'http://127.0.0.1:3000', ws: true },
            '/api': 'http://127.0.0.1:3000',
        },
    },
    // Entradas independentes para o menu, os jogos e a página estática de atribuições.
    build: {
        rollupOptions: {
            input: {
                main: 'index.html',
                cards: 'cards.html',
                marbles: 'marbles.html',
                swing: 'swing.html',
                guitar: 'guitar.html',
                attributions: 'third-party.html',
            },
        },
    },
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./src/test-setup.ts'],
        include: ['src/**/*.{test,spec}.{ts,tsx}'],
    },
})
