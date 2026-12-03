import { useId } from 'react'

import { SegmentedControl } from '../design/index.js'
import { MARBLE_STYLES } from './realisticArt.js'
import {
    type MarblesAppearance as Appearance,
    type MarblesTheme,
} from './useMarblesAppearance.js'

const options: { value: MarblesTheme; label: string }[] = [
    { value: 'classic', label: 'Clássico' },
    { value: 'realistic', label: 'Detalhado' },
]

export function MarblesAppearance({
    appearance,
    setup = false,
}: {
    appearance: Appearance
    setup?: boolean
}) {
    const id = useId()

    return (
        <div className="marbles-appearance">
            <SegmentedControl
                legend="Visual da partida"
                name={`marbles-theme-${id}`}
                value={appearance.theme}
                options={options}
                onChange={appearance.selectTheme}
            />
            {appearance.failed && (
                <p role="status">
                    O visual Detalhado falhou. Campo no Clássico.
                </p>
            )}
            {appearance.theme === 'realistic' && !appearance.art && (
                <p role="status">Carregando visual Detalhado…</p>
            )}
            {setup && appearance.art && (
                <fieldset className="ds-segmented marbles-shooter">
                    <legend>Bolita de tiro</legend>
                    <div className="ds-segmented-options">
                        {MARBLE_STYLES.map(({ id: style, label, url }) => (
                            <label
                                key={style}
                                className="ds-segment marbles-shooter__choice"
                            >
                                <input
                                    type="radio"
                                    name={`marbles-shooter-${id}`}
                                    checked={appearance.shooter === style}
                                    onChange={() =>
                                        appearance.selectShooter(style)
                                    }
                                />
                                <img src={url} alt="" width={36} height={36} />
                                {label}
                            </label>
                        ))}
                    </div>
                </fieldset>
            )}
        </div>
    )
}
