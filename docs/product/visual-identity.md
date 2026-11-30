# Identidade visual do Guess My Move

![Símbolo do Guess My Move em dourado sobre fundo escuro](../../apps/web/public/brand/guess-my-move-mark.png)

O símbolo combina dois cantos de enquadramento e três pontos que aumentam ao longo de uma trajetória. O enquadramento remete à câmera e os pontos representam um gesto em movimento. No cabeçalho, o símbolo fica à esquerda do nome **Guess My Move**, escrito em Space Grotesk com peso 700.

## Cores e tipografia

| Uso                 | Token e valor               |
| ------------------- | --------------------------- |
| Fundo do símbolo    | `--ink` · `#090909`         |
| Traços e pontos     | `--gold-bright` · `#e0aa08` |
| Nome sobre o escuro | `--paper` · `#f6f4ef`       |

As telas usam Space Grotesk nos títulos e DM Sans no corpo. As fontes são servidas pelo aplicativo. Os [tokens do design system](../../apps/web/src/design/tokens.css) definem também superfícies, foco, espaçamento e forma dos controles.

## Arquivos e aplicação

- [Símbolo em PNG](../../apps/web/public/brand/guess-my-move-mark.png), 256 × 256 px. Use com o nome por extenso no cabeçalho e preserve a proporção quadrada e a margem interna do desenho.
- [Favicon em ICO](../../apps/web/public/favicon.ico), com versões de 16, 32 e 48 px. A aba mostra o símbolo estático no quadro final da animação. O fundo escuro mantém o dourado legível nas abas claras e escuras.
- [Símbolo animado em GIF](../../apps/web/public/brand/guess-my-move-mark-animated.gif) e [logotipo animado em GIF](../../apps/web/public/brand/guess-my-move-logo-animated.gif). A abertura aprovada desenha os cantos, faz uma varredura sobre o símbolo e acende os três pontos em sequência. No logotipo completo, o nome aparece junto da formação do símbolo. A animação termina com dois segundos de pausa sobre a marca antes de reiniciar. Use os GIFs em prévias e apresentações.

A [página inicial](../../apps/web/src/home/HomePage.tsx) combina o símbolo com o nome em texto. Na abertura, o [GIF do cabeçalho](../../apps/web/public/brand/guess-my-move-mark-intro.gif) roda uma vez e para no quadro final. Se o visitante preferir movimento reduzido, o navegador usa o símbolo estático. O nome em texto identifica a marca para leitores de tela. As páginas do aplicativo apontam para o mesmo favicon local. Ao revisar o símbolo, exporte juntos o PNG e o ICO, confira o desenho a 16 px e verifique o carregamento dos dois arquivos em um build com o prefixo de release.
