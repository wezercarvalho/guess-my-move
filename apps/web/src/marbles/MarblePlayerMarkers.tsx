import {
    DEFAULT_PHYSICS,
    type Body,
    type Competitor,
    type FieldDecor,
} from '@guess-my-move/marbles'
import { type CSSProperties } from 'react'

import { marblePlayerColor } from './playerColors.js'

interface MarkerBody extends Pick<Body, 'pos' | 'radius'> {
    owner: Competitor
}

export function MarblePlayerMarkers({
    field,
    resting,
    shooterOwner,
    ownRole,
    names,
}: {
    field: readonly Body[]
    resting: FieldDecor['resting']
    shooterOwner: Competitor
    ownRole: Competitor
    names: Record<Competitor, string> | null
}) {
    const shooter = field[0]
    const markers: MarkerBody[] = shooter
        ? [{ ...shooter, owner: shooterOwner }, ...(resting ?? [])]
        : (resting ?? [])

    return (
        <div className="marbles-player-markers" aria-hidden="true">
            {markers.map(({ pos, radius, owner }) => {
                const below = pos.y - radius < 80
                const edge = below ? pos.y + radius : pos.y - radius
                const style = {
                    '--marker-x': `${(pos.x / DEFAULT_PHYSICS.width) * 100}%`,
                    '--marker-y': `${(edge / DEFAULT_PHYSICS.height) * 100}%`,
                    color: marblePlayerColor(owner, ownRole),
                } as CSSProperties

                return (
                    <div
                        key={owner}
                        className="marbles-player-marker"
                        data-side={owner === ownRole ? 'own' : 'rival'}
                        data-active={Boolean(shooter) && owner === shooterOwner}
                        data-below={below}
                        style={style}
                    >
                        <span className="marbles-player-marker__triangle" />
                        {names && (
                            <span className="marbles-player-marker__name">
                                {names[owner]}
                            </span>
                        )}
                    </div>
                )
            })}
        </div>
    )
}
