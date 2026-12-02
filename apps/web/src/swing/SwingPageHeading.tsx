import { Eyebrow } from '../design/index.js'

export function SwingPageHeading({
    id,
    title,
    description,
}: {
    id: string
    title: string
    description: string
}) {
    return (
        <header className="swing-map-select__header">
            <Eyebrow>Teia Urbana</Eyebrow>
            <h1 id={id}>{title}</h1>
            <p>{description}</p>
        </header>
    )
}
