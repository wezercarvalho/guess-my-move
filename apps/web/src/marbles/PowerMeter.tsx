import { type CSSProperties } from 'react'

/**
 * Barra de força controlada pela altura da mão esquerda. Vertical como o gesto
 * (sobe a mão, sobe a barra); avisa quando a mão esquerda sai da câmera e a
 * força fica parada no último valor.
 */
export function PowerMeter({ power, handVisible }: { power: number; handVisible: boolean }) {
    const percent = Math.round(Math.min(Math.max(power, 0), 1) * 100)
    return (
        <div className={`power-meter${handVisible ? '' : ' power-meter--idle'}`}>
            <div
                className="power-meter-track"
                role="meter"
                aria-label="Força"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                aria-valuetext={`${percent}%${handVisible ? '' : ', mão esquerda fora da câmera'}`}
                data-testid="power-meter"
                style={{ '--power': `${percent}%` } as CSSProperties}
            >
                <div className="power-meter-fill" />
            </div>
            <p className="power-meter-value">{percent}%</p>
            <p className="power-meter-label">{handVisible ? 'Força' : 'Mão esquerda fora'}</p>
        </div>
    )
}
