import { modes, type ModeId, type Opponent } from '@guess-my-move/marbles'
import { useId, type ReactNode } from 'react'

import { Button, Panel, SegmentedControl } from '../design/index.js'
import bete from './art/bete.webp'
import cova from './art/cova.webp'
import triangulo from './art/triangulo.webp'
import { BOT_LEVEL_LABEL, BOT_LEVEL_OPTIONS } from './botOptions.js'
import { type ShotControl } from './marblesController.js'
import { type MarblesGameView } from './useMarblesGame.js'

const MODE_PREVIEWS: Record<ModeId, { image: string; description: string }> = {
    bete: { image: bete, description: 'Acerte a bolinha-alvo.' },
    triangle: { image: triangulo, description: 'Tire as bolinhas do círculo.' },
    hole: { image: cova, description: 'Complete as três covas.' },
}

const SHOT_CONTROLS = [
    { value: 'pinch', label: 'Pinça' },
    { value: 'flick', label: 'Estalo (alpha)' },
] as const satisfies readonly { value: ShotControl; label: string }[]

const OPPONENTS = [
    { value: 'target', label: 'Contra a meta' },
    { value: 'bot', label: 'Contra o bot' },
] as const satisfies readonly { value: Opponent; label: string }[]

export function ShotControlSelection({ game }: { game: MarblesGameView }) {
    return (
        <SegmentedControl
            legend="Controle de tiro"
            name="shot-control"
            value={game.shotControl}
            options={SHOT_CONTROLS}
            onChange={game.setShotControl}
        />
    )
}

export function MarblesSetup({
    game,
    debugToggle,
}: {
    game: MarblesGameView
    debugToggle: ReactNode
}) {
    const id = useId()
    const online = game.playType === 'online'
    const bot = game.opponent === 'bot'
    const modeName =
        modes.find((mode) => mode.id === game.modeId)?.name ?? modes[0].name
    const shotLabel = game.shotControl === 'flick' ? 'Estalo (alpha)' : 'Pinça'
    const level = BOT_LEVEL_LABEL[game.botLevel]

    return (
        <section
            className="marbles-setup"
            data-testid="setup"
            aria-label="Preparação da partida"
        >
            <SegmentedControl
                legend="Onde jogar"
                name="play-type"
                value={game.playType}
                options={[
                    { value: 'local', label: 'Local' },
                    { value: 'online', label: 'Online' },
                ]}
                onChange={game.setPlayType}
            />
            <fieldset className="ds-segmented marbles-mode-choice">
                <legend>Modo</legend>
                <div className="ds-segmented-options marbles-mode-options">
                    {modes.map((mode) => {
                        const preview = MODE_PREVIEWS[mode.id]
                        const labelId = `${id}-${mode.id}-name`
                        const descriptionId = `${id}-${mode.id}-description`
                        return (
                            <label
                                key={mode.id}
                                className="ds-segment marbles-mode-card"
                            >
                                <input
                                    type="radio"
                                    name="mode"
                                    checked={game.modeId === mode.id}
                                    aria-labelledby={labelId}
                                    aria-describedby={descriptionId}
                                    onChange={() => {
                                        game.setMode(mode.id)
                                    }}
                                />
                                <img
                                    src={preview.image}
                                    alt=""
                                    width={744}
                                    height={400}
                                />
                                <span className="marbles-mode-copy">
                                    <span
                                        className="marbles-mode-marker"
                                        aria-hidden="true"
                                    />
                                    <span>
                                        <strong id={labelId}>
                                            {mode.name}
                                        </strong>
                                        <small id={descriptionId}>
                                            {preview.description}
                                        </small>
                                    </span>
                                </span>
                            </label>
                        )
                    })}
                </div>
            </fieldset>
            <Panel
                aria-label="Opções da partida"
                className="marbles-setup-options"
            >
                <div className="marbles-setup-settings">
                    {!online && (
                        <SegmentedControl
                            legend="Adversário"
                            name="opponent"
                            value={game.opponent}
                            options={OPPONENTS}
                            onChange={game.setOpponent}
                        />
                    )}
                    {!online && bot && (
                        <details className="marbles-setup-details">
                            <summary>
                                Dificuldade <span>{level}</span>
                            </summary>
                            <SegmentedControl
                                legend="Nível do bot"
                                name="bot-level"
                                value={game.botLevel}
                                options={BOT_LEVEL_OPTIONS}
                                onChange={game.setBotLevel}
                            />
                        </details>
                    )}
                    <details className="marbles-setup-details">
                        <summary>
                            Opções de tiro <span>{shotLabel}</span>
                        </summary>
                        <ShotControlSelection game={game} />
                    </details>
                    <div className="marbles-setup-debug">{debugToggle}</div>
                </div>
                <div className="marbles-setup-start">
                    <p role="status" aria-label="Configuração da partida">
                        {modeName} ·{' '}
                        {online
                            ? 'Online'
                            : bot
                              ? `Bot ${level.toLowerCase()}`
                              : 'Contra a meta'}{' '}
                        · {shotLabel}
                    </p>
                    {online ? (
                        <p>Crie uma sala ou entre com um código.</p>
                    ) : (
                        <>
                            <p>
                                A câmera é usada para reconhecer o gesto durante
                                o jogo.
                            </p>
                            <Button onClick={game.startMatch}>
                                Começar partida
                            </Button>
                        </>
                    )}
                </div>
            </Panel>
        </section>
    )
}
