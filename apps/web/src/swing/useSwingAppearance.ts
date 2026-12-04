import { useEffect, useState } from 'react'

import { type SwingVisual } from './swingVisual.js'

const STORAGE_KEY = 'gmm.swing.visual'

function readVisual(): SwingVisual {
    try {
        return localStorage.getItem(STORAGE_KEY) === 'detailed'
            ? 'detailed'
            : 'classic'
    } catch {
        return 'classic'
    }
}

function saveVisual(visual: SwingVisual) {
    try {
        localStorage.setItem(STORAGE_KEY, visual)
    } catch {
        // A preferência continua válida durante a sessão.
    }
}

export function useSwingAppearance(
    enabled: boolean,
    ready: boolean,
    apply: (visual: SwingVisual) => Promise<boolean>,
) {
    const [visual, setVisual] = useState<SwingVisual>(readVisual)
    const [applied, setApplied] = useState<SwingVisual>('classic')
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        if (!enabled || !ready) return
        let current = true
        void apply(visual).then(
            (success) => {
                if (!current || !success) return
                setApplied(visual)
                saveVisual(visual)
            },
            () => {
                if (!current) return
                setFailed(true)
                setApplied('classic')
                setVisual('classic')
            },
        )
        return () => {
            current = false
        }
    }, [enabled, ready, visual, apply])

    return {
        visual,
        applied,
        failed,
        loading:
            enabled && visual === 'detailed' && applied !== visual && ready,
        select: (visual: SwingVisual) => {
            setFailed(false)
            setVisual(visual)
        },
    }
}
