import { useCallback, useEffect, useState } from 'react'

import {
    loadRealisticArt,
    MARBLE_STYLES,
    type MarbleStyle,
    type RealisticArt,
} from './realisticArt.js'

export type MarblesTheme = 'classic' | 'realistic'

const THEME_KEY = 'gmm.marbles.theme'
const STYLE_KEY = 'gmm.marbles.shooter-style'

function readPreference(key: string): string | null {
    try {
        return localStorage.getItem(key)
    } catch {
        return null
    }
}

function savePreference(key: string, value: string): void {
    try {
        localStorage.setItem(key, value)
    } catch {
        // A seleção continua funcionando quando o navegador bloqueia o armazenamento.
    }
}

export function useMarblesAppearance() {
    const [theme, setTheme] = useState<MarblesTheme>(() =>
        readPreference(THEME_KEY) === 'realistic' ? 'realistic' : 'classic',
    )
    const [shooter, setShooter] = useState<MarbleStyle>(() => {
        const saved = readPreference(STYLE_KEY)
        return MARBLE_STYLES.find(({ id }) => id === saved)?.id ?? 'glass'
    })
    const [art, setArt] = useState<RealisticArt | null>(null)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        if (theme !== 'realistic') return

        let current = true
        void loadRealisticArt().then(
            (loaded) => {
                if (!current) return
                setArt(loaded)
                savePreference(THEME_KEY, 'realistic')
            },
            () => {
                if (!current) return
                setFailed(true)
                setTheme('classic')
            },
        )

        return () => {
            current = false
        }
    }, [theme])

    function selectTheme(value: MarblesTheme): void {
        setFailed(false)
        setTheme(value)
        if (value === 'classic') savePreference(THEME_KEY, value)
    }

    function selectShooter(value: MarbleStyle): void {
        setShooter(value)
        savePreference(STYLE_KEY, value)
    }

    const fallback = useCallback(() => {
        setTheme('classic')
        setFailed(true)
        savePreference(THEME_KEY, 'classic')
    }, [])

    return {
        theme,
        shooter,
        art: theme === 'realistic' ? art : null,
        failed,
        selectTheme,
        selectShooter,
        fallback,
    }
}

export type MarblesAppearance = ReturnType<typeof useMarblesAppearance>
