import { useId } from 'react'

import { PrivacyNotice } from '../shared/PrivacyNotice.js'
import marblesCover from './art/marbles.webp'
import swingCover from './art/swing.webp'

interface GameCardProps {
    title: string
    description: string
    href: string
    action: string
    cover: string
}

function GameCard({ title, description, href, action, cover }: GameCardProps) {
    const headingId = useId()
    return (
        <article aria-labelledby={headingId} className="ds-panel game-card">
            <img
                className="game-card-cover"
                src={cover}
                width="1536"
                height="1024"
                alt=""
            />
            <div className="game-card-body">
                <h3 id={headingId}>{title}</h3>
                <p>{description}</p>
                <a className="ds-button ds-button--primary" href={href}>
                    {action}
                    <span aria-hidden="true">→</span>
                </a>
            </div>
        </article>
    )
}

export function HomePage() {
    return (
        <main className="home">
            <header className="home-brand">
                <img
                    src={`${import.meta.env.BASE_URL}brand/guess-my-move-mark.png`}
                    width="32"
                    height="32"
                    alt=""
                />
                <span>Guess My Move</span>
            </header>

            <div className="home-intro">
                <div>
                    <h1>
                        Jogue com <em>as mãos.</em>
                    </h1>
                    <p>A webcam capta seus gestos para controlar o jogo.</p>
                </div>
                <PrivacyNotice />
            </div>

            <section className="home-games" aria-labelledby="home-games-title">
                <h2 id="home-games-title">Escolha seu jogo</h2>
                <div className="game-cards">
                    <GameCard
                        title="Bolinhas de gude"
                        description="Mire com a mão e jogue Bete, Triângulo e Cova. Desafie a meta ou enfrente o bot."
                        href="marbles.html"
                        action="Jogar bolinhas"
                        cover={marblesCover}
                    />
                    <GameCard
                        title="Arranha-Teia"
                        description="Escolha a cidade, lance teias com as mãos e balance entre os prédios."
                        href="swing.html"
                        action="Jogar Arranha-Teia"
                        cover={swingCover}
                    />
                </div>
            </section>

            <footer className="home-footer">
                <a href="third-party.html">Licenças e atribuições</a>
            </footer>
        </main>
    )
}
