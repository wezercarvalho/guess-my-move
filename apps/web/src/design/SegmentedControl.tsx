import { useId } from 'react'

import './segmented-control.css'

export interface SegmentedOption<T extends string> {
    value: T
    label: string
    description?: string
}

export interface SegmentedControlProps<T extends string> {
    /** Legenda do grupo (nome acessível do `fieldset`). */
    legend: string
    /** Use quando o título do grupo já está visível no controle que o abre. */
    hideLegend?: boolean
    /** Nome compartilhado pelos botões de rádio. */
    name: string
    value: T
    options: readonly SegmentedOption<T>[]
    onChange: (value: T) => void
}

/** Um grupo de botões de rádio nativos, com opções em linhas quando há descrições. */
export function SegmentedControl<T extends string>({
    legend,
    hideLegend = false,
    name,
    value,
    options,
    onChange,
}: SegmentedControlProps<T>) {
    const id = useId()
    const hasDescriptions = options.some(({ description }) =>
        Boolean(description),
    )

    return (
        <fieldset
            className={
                hasDescriptions
                    ? 'ds-segmented ds-segmented--described'
                    : 'ds-segmented'
            }
        >
            <legend className={hideLegend ? 'sr-only' : undefined}>
                {legend}
            </legend>
            <div className="ds-segmented-options">
                {options.map((option, index) => {
                    const labelId = `${id}-${index}-label`
                    const descriptionId = `${id}-${index}-description`
                    return (
                        <label
                            key={option.value}
                            className={
                                hasDescriptions
                                    ? 'ds-segment ds-segment--described'
                                    : 'ds-segment'
                            }
                        >
                            <input
                                type="radio"
                                name={name}
                                checked={value === option.value}
                                aria-labelledby={
                                    hasDescriptions ? labelId : undefined
                                }
                                aria-describedby={
                                    option.description
                                        ? descriptionId
                                        : undefined
                                }
                                onChange={() => onChange(option.value)}
                            />
                            {hasDescriptions ? (
                                <>
                                    <span
                                        className="ds-segment-marker"
                                        aria-hidden="true"
                                    />
                                    <span>
                                        <strong
                                            className="ds-segment-label"
                                            id={labelId}
                                        >
                                            {option.label}
                                        </strong>
                                        {option.description && (
                                            <small
                                                className="ds-segment-description"
                                                id={descriptionId}
                                            >
                                                {option.description}
                                            </small>
                                        )}
                                    </span>
                                </>
                            ) : (
                                option.label
                            )}
                        </label>
                    )
                })}
            </div>
        </fieldset>
    )
}
