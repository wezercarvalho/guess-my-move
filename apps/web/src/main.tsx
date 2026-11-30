import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './shared/faviconMotion.js'
import { App } from './App.js'

const container = document.getElementById('root')
if (!container) {
    throw new Error('Elemento #root não encontrado no index.html.')
}

createRoot(container).render(
    <StrictMode>
        <App />
    </StrictMode>,
)
