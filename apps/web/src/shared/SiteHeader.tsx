import './site-brand.css'
import './game-header.css'

/** Marca compartilhada pela home e pelo cabeçalho de navegação dos jogos. */
export function SiteHeader({ homeHref }: { homeHref?: string }) {
    const size = homeHref ? 28 : 32
    const brandRoot = `${import.meta.env.BASE_URL}brand`
    const brand = (
        <>
            <picture>
                <source
                    media="(prefers-reduced-motion: no-preference)"
                    srcSet={`${brandRoot}/guess-my-move-mark-home.gif`}
                />
                <img
                    src={`${brandRoot}/guess-my-move-mark.png`}
                    alt=""
                    width={size}
                    height={size}
                />
            </picture>
            <span>Guess My Move</span>
        </>
    )

    if (!homeHref) return <header className="site-brand">{brand}</header>

    return (
        <header className="game-header">
            <div className="game-header-inner">
                <a className="game-header-brand" href={homeHref}>
                    {brand}
                </a>
                <a href={homeHref}>
                    <span aria-hidden="true">←</span> Voltar ao início
                </a>
            </div>
        </header>
    )
}
