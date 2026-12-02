import { type Outcome } from '@guess-my-move/marbles'
import { useEffect, useRef } from 'react'

export function MarblesResult({
    outcome,
    label,
    rounds,
}: {
    outcome: Outcome | null
    label: string
    rounds: readonly Outcome[]
}) {
    const wins = rounds.filter((round) => round === 'win').length
    const losses = rounds.filter((round) => round === 'loss').length
    const draws = rounds.length - wins - losses
    const heading = useRef<HTMLHeadingElement>(null)
    useEffect(() => {
        heading.current?.focus()
    }, [])
    return (
        <div className="marbles-result-heading">
            <h2
                ref={heading}
                tabIndex={-1}
                className="endgame-result"
                data-outcome={outcome}
            >
                {label}
            </h2>
            {rounds.length > 0 && (
                <p>
                    {wins} {wins === 1 ? 'rodada vencida' : 'rodadas vencidas'}{' '}
                    · {losses}{' '}
                    {losses === 1 ? 'rodada perdida' : 'rodadas perdidas'}
                    {draws > 0 &&
                        ` · ${draws} ${draws === 1 ? 'empate' : 'empates'}`}
                </p>
            )}
        </div>
    )
}
