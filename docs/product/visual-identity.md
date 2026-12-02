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
- [Favicon em ICO](../../apps/web/public/favicon.ico), com versões de 16, 32 e 48 px. O quadro final serve de ícone estático durante a pausa e em páginas sem o módulo de animação. O fundo escuro mantém o dourado legível nas abas claras e escuras.
- [Símbolo animado em GIF](../../apps/web/public/brand/guess-my-move-mark-animated.gif) e [logotipo animado em GIF](../../apps/web/public/brand/guess-my-move-logo-animated.gif). A abertura aprovada desenha os cantos, faz uma varredura sobre o símbolo e acende os três pontos em sequência. No logotipo completo, o nome aparece junto da formação do símbolo. A animação termina com dois segundos de pausa sobre a marca antes de reiniciar. Use os GIFs em prévias e apresentações.

A página inicial e a Bolita usam o [cabeçalho compartilhado](../../apps/web/src/shared/SiteHeader.tsx) para combinar o símbolo com o nome em texto. O [GIF do cabeçalho](../../apps/web/public/brand/guess-my-move-mark-home.gif) começa na abertura e repete após uma pausa de cinco segundos. O nome em texto identifica a marca para leitores de tela. Na home e nos jogos, o [módulo do favicon](../../apps/web/src/shared/faviconMotion.ts) alterna quadros PNG para reproduzir o mesmo ciclo na aba. Quando a aba fica em segundo plano, o módulo pausa e restaura o ICO. A preferência por movimento reduzido mantém o cabeçalho e o favicon estáticos. Ao revisar o símbolo, exporte juntos o PNG e o ICO, confira o desenho a 16 px e verifique o carregamento dos dois arquivos em um build com o prefixo de release.

## Opções com descrição

Use o [controle segmentado compartilhado](../../apps/web/src/design/SegmentedControl.tsx) para opções de texto. Ao informar uma descrição, as opções passam a ocupar uma linha inteira. A seleção combina borda dourada, marcador de rádio e superfície escura. As descrições usam o tamanho de texto pequeno do design system. Cards que também exibem imagens podem reutilizar o marcador e o estilo da descrição.

## Prévias para revisão

Apresente a tela em desktop e celular, com cada estado que altera o conteúdo, os controles ou a próxima ação. Inclua as variantes condicionais pertinentes, como opções expandidas, espera, permissão negada e erro. Marque quais estados usam dados de demonstração.

Quando a tela rolar, inclua uma captura contínua e mostre a primeira dobra e os trechos seguintes na ordem da rolagem. Identifique a versão e o tamanho da janela para a comparação.
