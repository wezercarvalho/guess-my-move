import { ensurePilotRelease } from '../realtime/pilotRelease.js'
import { SwingOnline } from './SwingOnline.js'
import { useCallback, useEffect, useState } from 'react'

import { Button, Panel } from '../design/index.js'
import { CitySelect } from './CitySelect.js'
import {
    type CityCatalog,
    type CityMap,
    DEFAULT_CITY_MAP,
    fetchCityCatalog,
    resolveCityMap,
} from './cityCatalog.js'
import { SwingPageHeading } from './SwingPageHeading.js'
import { SwingScreen } from './SwingScreen.js'
import { type SwingDeps } from './useSwingGame.js'

export interface SwingAppProps {
    /** Injetável para testes; por padrão lê o catálogo da própria origem. */
    loadCatalog?: () => Promise<CityCatalog>
    deps?: SwingDeps
}

const loadDefaultCatalog = () =>
    fetchCityCatalog(`${import.meta.env.BASE_URL}swing/cities.json`)

function cityFromUrl(catalog: CityCatalog): CityMap | null {
    const params = new URL(window.location.href).searchParams
    const city = params.get('city')
    if (
        params.get('mode') === 'training' ||
        (city && city !== DEFAULT_CITY_MAP.id)
    ) {
        setCityInUrl(null)
        return null
    }
    return resolveCityMap(catalog, city)
}

function setCityInUrl(id: string | null): void {
    const url = new URL(window.location.href)
    url.searchParams.delete('mode')
    url.searchParams.delete('city')
    if (id) url.searchParams.set('city', id)
    window.history.replaceState(
        null,
        '',
        `${url.pathname}${url.search}${url.hash}`,
    )
}

/** Porta do Arranha-Teia: catálogo/seleção primeiro; só então monta câmera, WebGL e jogo. */
export function SwingApp({
    loadCatalog = loadDefaultCatalog,
    deps,
}: SwingAppProps) {
    const [online, setOnline] = useState(false)
    const [traveler, setTraveler] = useState(false)
    const [attempt, setAttempt] = useState(0)
    const [catalog, setCatalog] = useState<CityCatalog | null>(null)
    const [selected, setSelected] = useState<CityMap | null>(null)
    const [failure, setFailure] = useState<string | null>(null)

    useEffect(() => {
        let active = true
        loadCatalog().then(
            (loaded) => {
                if (!active) return
                setCatalog(loaded)
                setSelected(cityFromUrl(loaded))
            },
            () => {
                if (active) setFailure('Não foi possível carregar os mapas.')
            },
        )
        return () => {
            active = false
        }
    }, [loadCatalog, attempt])

    useEffect(() => {
        if (online || selected || traveler) return
        let active = true
        void ensurePilotRelease(() => active)
        return () => {
            active = false
        }
    }, [online, selected, traveler])

    const select = useCallback((map: CityMap) => {
        setCityInUrl(map.id)
        setSelected(map)
    }, [])

    const change = useCallback(() => {
        setTraveler(true)
        setCityInUrl(null)
        setSelected(null)
    }, [])

    const retry = useCallback(() => {
        setCatalog(null)
        setFailure(null)
        setAttempt((value) => value + 1)
    }, [])

    if (failure) {
        return (
            <main className="app app-wide swing-map-state">
                <SwingPageHeading
                    id="swing-map-error-title"
                    title="Mapas indisponíveis"
                    description="Tente carregar o catálogo outra vez."
                />
                <Panel raised>
                    <p role="alert">{failure}</p>
                    <Button onClick={retry}>Tentar novamente</Button>
                </Panel>
            </main>
        )
    }
    if (!catalog) {
        return (
            <main className="app app-wide swing-map-state" aria-busy="true">
                <SwingPageHeading
                    id="swing-map-loading-title"
                    title="Carregando mapas…"
                    description="Aguarde a lista de cidades."
                />
            </main>
        )
    }
    if (online)
        return (
            <SwingOnline
                catalog={catalog}
                onBack={() => setOnline(false)}
                {...(deps ? { deps } : {})}
            />
        )
    if (!selected && !traveler)
        return (
            <main
                className="app app-wide swing-map-select"
                aria-labelledby="mode-select-title"
            >
                <SwingPageHeading
                    id="mode-select-title"
                    title="Escolha o modo"
                    description="Explore Midtown Manhattan ou jogue em dupla."
                />
                <div className="swing-map-grid">
                    <Panel raised className="swing-map-card">
                        <div
                            className="swing-map-card__skyline"
                            data-map="midtown"
                            aria-hidden="true"
                        >
                            <span />
                            <span />
                            <span />
                            <span />
                            <span />
                        </div>
                        <h2>Viajante</h2>
                        <p>Explore Midtown Manhattan no seu ritmo.</p>
                        <Button onClick={() => setTraveler(true)}>
                            Abrir Viajante
                        </Button>
                    </Panel>
                    <Panel raised className="swing-map-card">
                        <div
                            className="swing-map-card__skyline"
                            data-map="cooperativo"
                            aria-hidden="true"
                        >
                            <span />
                            <span />
                            <span />
                            <span />
                            <span />
                        </div>
                        <h2>Cooperativo online</h2>
                        <p>
                            Convide outra pessoa para coletar os sinais pela
                            cidade.
                        </p>
                        <Button onClick={() => setOnline(true)}>
                            Abrir cooperativo online
                        </Button>
                    </Panel>
                </div>
            </main>
        )
    if (!selected)
        return (
            <CitySelect
                catalog={{
                    ...catalog,
                    maps: catalog.maps.filter(
                        ({ id }) => id === DEFAULT_CITY_MAP.id,
                    ),
                }}
                onSelect={select}
                onBack={() => setTraveler(false)}
            />
        )
    return (
        <main className="app app-wide app-fill">
            <SwingScreen
                key={selected.id}
                map={selected}
                onChangeMap={change}
                {...(deps === undefined ? {} : { deps })}
            />
        </main>
    )
}
