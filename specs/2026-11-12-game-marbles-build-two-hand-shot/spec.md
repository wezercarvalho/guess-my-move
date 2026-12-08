---
id: 2026-11-12-game-marbles-build-two-hand-shot
title: Tiro das bolinhas com as duas mãos — força pela altura da esquerda, direção pelo indicador da direita e soltura por joinha
slug: game-marbles-build-two-hand-shot
strategy: sdd
domain: game
capability: marbles
objective: build-two-hand-shot
summary: Substitui o estalo (alpha) por um controle de tiro estável com as duas mãos, ao lado da pinça, que continua como padrão. A mão esquerda sobe e desce para encher uma barra de força (altura no quadro); o indicador da mão direita aponta a direção da seta; um joinha (👍) de qualquer mão solta a bolinha com a força e a direção travadas antes do gesto, e o estalo (punho fechado seguido de joinha na mesma mão) solta na hora, com os valores travados antes do punho. O detector de mão do jogo passa a ler duas mãos e a lateralidade nativa do MediaPipe.
status: implementing
owners:
    - Robson
reviewers: []
aliases:
    - duas mãos
    - two hands
    - barra de força
    - força pela altura
    - mão esquerda força
    - mão direita direção
    - indicador aponta
    - joinha
    - polegar para cima
    - Thumb_Up
    - estalo
    - punho fechado e joinha
    - Closed_Fist
    - lateralidade
    - handedness
    - numHands 2
    - substitui o estalo
    - mantém a pinça
code_paths:
    - packages/marbles/
    - apps/web/src/marbles/
    - apps/web/src/tracker/
related_specs:
    - 2026-10-27-game-marbles-bete-build-pinch-shot
    - 2026-10-27-game-marbles-bete-refine-flick-thumb-release
    - 2026-10-29-game-marbles-modes-build-single-player-matches
    - 2026-10-31-game-marbles-add-online-multiplayer
    - 2026-11-06-frontend-marbles-extract-capture-input
supersedes: []
branch: feat/marbles-two-hand-shot
constitution_version: 1.0.0
created_at: 2026-11-12
updated_at: 2026-12-08
---

# Tiro das bolinhas com as duas mãos

## Resumo

O jogo das bolinhas passa a oferecer, ao lado da pinça (que continua como padrão), um controle de tiro estável com as duas mãos e papéis separados: a mão **esquerda** controla só a **força**, subindo e descendo no quadro da câmera, e uma barra de força na tela mostra o valor; a mão **direita** controla só a **direção**, apontando com o indicador, e a seta de mira mostra para onde a bolinha vai. Um **joinha (👍)** de qualquer uma das mãos solta a bolinha; o **estalo** — punho fechado seguido de joinha na mesma mão — também solta, sem a espera de confirmação do joinha simples. O estalo antigo (abertura do polegar, alpha) deixa de existir; a pinça não muda. No controle de duas mãos, o detector de mão do jogo passa a ler duas mãos por quadro e a identificar cada uma pela lateralidade informada pelo próprio MediaPipe.

## Problema

Hoje uma única mão faz tudo: na pinça, a distância do puxão define força e direção juntas; no estalo, a velocidade de abertura do polegar define a força. Força e direção acopladas num só movimento tornam difícil ajustar uma sem estragar a outra, e a força do estalo depende de um movimento rápido difícil de repetir. O jogador não vê a força antes de soltar. Separar força e direção entre as mãos, com a força visível numa barra, deixa o tiro previsível e ajustável antes do disparo.

## Objetivos

- Força e direção ajustáveis de forma independente, cada uma por uma mão.
- Força visível antes do disparo, numa barra de 0% a 100%.
- Disparo por um gesto discreto (joinha) que não altera a mira escolhida.
- Dois controles de tiro estáveis no seletor: Pinça (padrão, inalterada) e Duas mãos, no lugar do Estalo (alpha).

## Fora de escopo

- Física, regras dos modos (Bete, Triângulo, Cova), bot e placar: não mudam.
- Protocolo online: o tiro continua sendo enviado como vetor de velocidade; nada novo trafega na rede.
- Outros jogos (cartas, guitarra, Arranha-Teia) e seus detectores.
- Opção para canhotos (inverter os papéis das mãos).
- Ajuste fino de limiares com medição em usuários; os valores iniciais serão calibrados no teste com câmera real (NFR-003).

## Atores

- **Jogador:** joga diante da webcam com as duas mãos visíveis.
- **Adversário (bot ou pessoa online):** não é afetado; continua vendo a seta de intenção e o tiro aplicado.

## Histórias de usuário

### US-001 — Escolher a força com a mão esquerda (P1)

Como jogador, quero subir e descer a mão esquerda para escolher a força e vê-la numa barra, para saber quão forte vou atirar antes de soltar.

**Teste independente:** com só a mão esquerda no quadro, mover a mão de baixo para cima enche a barra de 0% a 100% e parar a mão mantém o valor.

**Critérios de aceitação:**

1. **Dado** a mão esquerda na faixa inferior do quadro, **quando** ela fica parada, **então** a barra mostra 0%.
2. **Dado** a mão esquerda na faixa superior do quadro, **quando** ela fica parada, **então** a barra mostra 100%.
3. **Dado** a mão esquerda entre as faixas, **quando** ela sobe, **então** a barra aumenta continuamente, e **quando** desce, diminui.
4. **Dado** que a mão esquerda sai do quadro, **quando** a mira continua, **então** a barra mantém o último valor e indica que a mão esquerda não está visível.

### US-002 — Apontar a direção com a mão direita (P1)

Como jogador, quero apontar com o indicador da mão direita para mirar, para escolher a direção sem mexer na força.

**Teste independente:** com só a mão direita no quadro, girar o indicador gira a seta de mira em volta da bolinha de tiro, sem mudar a barra de força.

**Critérios de aceitação:**

1. **Dado** o indicador da mão direita apontando para cima na tela, **quando** a mira é exibida, **então** a seta aponta para cima no campo.
2. **Dado** o indicador apontando para a esquerda da tela (já espelhada como um espelho), **quando** a mira é exibida, **então** a seta aponta para a esquerda no campo.
3. **Dado** que a mão direita sai do quadro, **quando** a mira continua, **então** a seta mantém a última direção e indica que a mão direita não está visível.

### US-003 — Soltar a bolinha com joinha (P1)

Como jogador, quero fazer joinha (👍) para soltar a bolinha, para disparar sem desmontar a força e a direção que escolhi.

**Teste independente:** com força e direção definidas, fazer joinha com qualquer mão dispara um tiro cuja força e direção são as exibidas imediatamente antes do gesto.

**Critérios de aceitação:**

1. **Dado** força e direção definidas na minha vez, **quando** faço joinha com a mão esquerda ou com a direita, **então** a bolinha é lançada.
2. **Dado** que a mão muda de forma ao fechar para o joinha, **quando** o tiro sai, **então** força e direção são as do último quadro estável antes do gesto começar, não as do quadro do gesto.
3. **Dado** que ainda não houve direção lida desde o início da vez, **quando** faço joinha, **então** nada é lançado e a tela explica que falta apontar com a mão direita.
4. **Dado** força 0%, **quando** faço joinha, **então** nada é lançado e a tela explica que falta força.
5. **Dado** um tiro disparado, **quando** o joinha continua mantido, **então** nenhum segundo tiro sai até o joinha ser desfeito e a vez seguinte começar.
6. **Dado** força e direção definidas, **quando** fecho o punho de uma mão e logo em seguida faço joinha com a mesma mão (estalo), **então** a bolinha sai no primeiro quadro do joinha, sem esperar a confirmação do joinha simples.
7. **Dado** um estalo, **quando** o tiro sai, **então** força e direção são as de antes de o punho começar a fechar.

### US-004 — Duas mãos no lugar do estalo (P2)

Como jogador, quero escolher entre a pinça e o controle de duas mãos, sem o estalo experimental, com guia de etapas para cada um.

**Teste independente:** o seletor de tiro oferece só Pinça (marcada por padrão) e Duas mãos, sem estalo nem selo alpha, e com Duas mãos o guia descreve as três etapas: força com a esquerda, direção com a direita, joinha para soltar.

**Critérios de aceitação:**

1. **Dado** a tela das bolinhas, **quando** abro as opções de tiro, **então** vejo Pinça marcada e Duas mãos, sem estalo nem selo alpha.
2. **Dado** uma URL com `?mode=duas-maos` ou a antiga `?mode=estalo`, **quando** a tela abre, **então** o controle de duas mãos é usado; sem o parâmetro, a pinça.
3. **Dado** a partida em andamento, **quando** olho o guia, **então** a etapa atual é destacada conforme o que já foi lido (força, direção, pronto para soltar).

## Requisitos funcionais

- **FR-001:** O detector de mão do jogo das bolinhas DEVE ler até duas mãos por quadro, cada uma com seus landmarks, o gesto reconhecido e a lateralidade (esquerda/direita) informada pelo MediaPipe.
- **FR-002:** A lateralidade DEVE ser apresentada do ponto de vista do jogador: a mão esquerda do jogador é a "esquerda", independentemente do espelhamento da imagem.
- **FR-003:** A força DEVE ser derivada da altura da mão esquerda no quadro, de 0% (faixa inferior) a 100% (faixa superior), com saturação nas faixas e variação contínua entre elas.
- **FR-004:** A força exibida DEVE ser suavizada para que o tremor natural da mão parada não faça a barra oscilar visivelmente.
- **FR-005:** A direção DEVE ser derivada do sentido do dedo indicador da mão direita (da base até a ponta), na mesma orientação espelhada que o jogador vê.
- **FR-006:** A tela DEVE exibir uma barra de força com o valor atual e a seta de mira com a direção atual durante a vez do jogador, e indicar quando a mão de cada papel não está visível.
- **FR-007:** Um joinha (gesto "polegar para cima" do reconhecedor) de qualquer mão, sustentado por um número mínimo de quadros, DEVE disparar o tiro uma única vez por vez.
- **FR-008:** O tiro disparado DEVE usar força e direção travadas no último quadro estável antes do início do joinha.
- **FR-009:** O tiro NÃO DEVE sair sem direção lida na vez ou com força 0%; a tela DEVE dizer o que falta.
- **FR-010:** A força DEVE ser convertida no mesmo intervalo de velocidade de tiro usado hoje (mesma velocidade mínima e máxima), para não alterar o equilíbrio dos modos, do bot e do online.
- **FR-011:** O estalo (alpha) DEVE ser removido do jogo das bolinhas (opção do seletor, guias, painel de depuração e código de leitura exclusivos dele) e substituído pela opção estável Duas mãos; a pinça DEVE continuar inalterada e como padrão, lendo uma mão por quadro.
- **FR-012:** O painel de depuração DEVE mostrar, para cada mão, se está visível, sua lateralidade, o gesto reconhecido, e os valores de força e direção.
- **FR-013:** O esqueleto das duas mãos DEVE ser desenhado sobre o preview da câmera.
- **FR-014:** O estalo — gesto "punho fechado" sustentado por um mínimo de quadros, seguido de joinha na mesma mão dentro de uma janela curta de tempo — DEVE disparar o tiro no primeiro quadro do joinha, uma única vez por gesto, respeitando a vez do jogador e os bloqueios de FR-009.
- **FR-015:** No estalo, força e direção DEVEM ser travadas no último quadro estável antes do início do punho.

## Requisitos não funcionais

- **NFR-001:** A leitura e a tradução das mãos DEVEM continuar no navegador; nenhum frame, landmark ou gesto sai do dispositivo (o online continua enviando só o vetor de tiro).
- **NFR-002:** A tradução de mãos em força, direção e disparo DEVE ser lógica pura, coberta por testes automatizados sem câmera.
- **NFR-003:** Limiares (faixas de altura, suavização, quadros do joinha) DEVEM ser constantes nomeadas e ajustáveis; nenhuma afirmação de precisão ou latência será feita sem medição com câmera real registrada na validação.
- **NFR-004:** A taxa de quadros processados não DEVE cair visivelmente em relação ao controle atual na máquina de referência do maintainer; a comparação é registrada na validação como observação, não como medição de desempenho.

## Edge cases

- **Só uma mão visível:** a mão visível controla seu papel; o outro valor fica no último lido. Joinha com a única mão visível dispara se força e direção já foram lidas na vez.
- **Duas mãos com a mesma lateralidade no mesmo quadro:** o quadro é ignorado para força e direção (os valores anteriores se mantêm).
- **Mãos cruzadas:** vale a lateralidade informada, não o lado da tela.
- **Joinha antes da vez do jogador ou durante o movimento das bolinhas:** ignorado; não acumula um tiro para depois.
- **Joinha mantido ao começar a vez seguinte:** não dispara; é preciso desfazer e refazer o gesto.
- **Punho sem joinha depois, ou joinha fora da janela do estalo:** não há estalo; um joinha tardio vale como joinha simples, com a confirmação normal.
- **Punho numa mão e joinha na outra:** não é estalo; o joinha vale como joinha simples.
- **Punho fechado fora da vez:** não arma estalo para a vez seguinte.
- **Indicador apontando para a câmera (dedo curto na imagem):** a direção não é atualizada enquanto o dedo projetado for curto demais para definir um sentido.
- **Câmera perde as duas mãos:** a barra e a seta se mantêm, com aviso de mãos ausentes.

## Hipóteses e dependências

- O reconhecedor de gestos do MediaPipe já usado pelo jogo (`gesture_recognizer.task`) informa lateralidade e reconhece o joinha (categoria "Thumb_Up") por mão. A identificação correta da lateralidade com a imagem espelhada DEVE ser verificada no plano e confirmada com câmera real.
- Detectar duas mãos pode custar mais por quadro que uma; o efeito é observado conforme NFR-004.
- Specs anteriores da pinça e do estalo permanecem como histórico validado; esta spec remove só o estalo do produto e mantém a pinça.

## Critérios mensuráveis de sucesso

- **SC-001:** Em teste com câmera real feito pelo maintainer, 10 tiros seguidos saem com a força e a direção que a barra e a seta mostravam antes do joinha, sem disparo acidental, com o resultado registrado na validação.
- **SC-002:** Os testes automatizados demonstram cada critério de aceitação de US-001 a US-004 sem câmera, incluindo o estalo.
- **SC-003:** Nenhuma referência funcional ao estalo antigo (abertura do polegar) permanece no jogo das bolinhas, a pinça continua com os mesmos testes passando, e os gates oficiais (`lint`, `typecheck`, `test`, `build`) passam.
