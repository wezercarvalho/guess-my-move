import { Button, Panel } from '../design/index.js'
import { type CityCatalog, type CityMap } from './cityCatalog.js'
import { SwingPageHeading } from './SwingPageHeading.js'

interface CitySelectProps {
    catalog: CityCatalog
    onSelect: (map: CityMap) => void
    onBack: () => void
}

/** Seleção de mapa antes da partida; ainda não cria câmera, detector, física ou WebGL. */
export function CitySelect({ catalog, onSelect, onBack }: CitySelectProps) {
    return (
        <main
            className="app app-wide swing-map-select"
            aria-labelledby="map-select-title"
        >
            <SwingPageHeading
                id="map-select-title"
                title="Escolha o mapa"
                description="Escolha a cidade que você quer explorar."
            />
            {catalog.maps.length === 0 && (
                <p role="alert">Midtown Manhattan está indisponível.</p>
            )}
            <div className="swing-map-grid">
                {catalog.maps.map((map) => (
                    <Panel raised className="swing-map-card" key={map.id}>
                        <div
                            className="swing-map-card__skyline"
                            aria-hidden="true"
                            data-map={map.id}
                        >
                            <span />
                            <span />
                            <span />
                            <span />
                            <span />
                        </div>
                        <div className="swing-map-card__title">
                            <div>
                                <h2>{map.name}</h2>
                                <p className="swing-map-region">{map.region}</p>
                            </div>
                            {map.recommended && catalog.maps.length > 1 ? (
                                <span className="swing-map-badge">
                                    Recomendado
                                </span>
                            ) : null}
                        </div>
                        <p>{map.description}</p>
                        <Button onClick={() => onSelect(map)}>
                            Viajar por {map.name}
                        </Button>
                    </Panel>
                ))}
            </div>
            <div>
                <Button variant="text" onClick={onBack}>
                    ← Trocar modo
                </Button>
            </div>
        </main>
    )
}
