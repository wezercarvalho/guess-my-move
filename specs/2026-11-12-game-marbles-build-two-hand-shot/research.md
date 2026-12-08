# Pesquisa — 2026-11-12-game-marbles-build-two-hand-shot

## R-001 — Lateralidade nativa do MediaPipe

- **Pergunta:** o detector já usado pelas bolinhas informa qual mão é a esquerda e a direita?
- **Evidência:** `@mediapipe/tasks-vision` 1.1.1 instalado (`node_modules/@mediapipe/tasks-vision/vision.d.ts`, verificado em 2026-11-12): `GestureRecognizerResult.handedness: Category[][]`, um vetor por mão, na mesma ordem de `landmarks` e `gestures`; `handednesses` é o nome antigo, marcado como obsoleto.
- **Decisão:** ler `result.handedness[i][0].categoryName` (`"Left"`/`"Right"`) e sua `score` para cada mão.
- **Alternativa rejeitada:** inferir a mão pelo lado da tela, como o Arranha-Teia (`swingController.signalsBySide`); falha com mãos cruzadas (CQ-005).

## R-002 — Convenção do rótulo com imagem não espelhada

- **Pergunta:** o rótulo `"Left"` corresponde à mão esquerda do jogador?
- **Evidência:** a documentação do MediaPipe Hands afirma que a lateralidade é calculada supondo imagem espelhada (câmera frontal, "selfie"); com imagem não espelhada o rótulo sai trocado. O próprio `vision.d.ts` registra a mesma convenção para os blendshapes do rosto: "Passing a horizontally mirrored image will invert these outputs". O app entrega ao detector o quadro cru do `<video>`; o espelhamento é só CSS (`.camera-preview { transform: scaleX(-1) }`).
- **Decisão:** a tradução para o ponto de vista do jogador (FR-002) inverte o rótulo: `"Right"` do MediaPipe = mão esquerda do jogador. A inversão fica numa única constante nomeada, coberta por teste, e é confirmada no teste com câmera real (SC-001). Se o teste mostrar o contrário, troca-se a constante.
- **Risco:** a convenção não pode ser comprovada sem câmera; por isso o painel de depuração mostra a lateralidade lida (FR-012).

## R-003 — Joinha

- **Evidência:** o modelo `gesture_recognizer.task` já baixado por `scripts/prepare-assets.mjs` tem as categorias prontas `None`, `Closed_Fist`, `Open_Palm`, `Pointing_Up`, `Thumb_Down`, `Thumb_Up`, `Victory` e `ILoveYou` (documentação do MediaPipe Gesture Recognizer). O jogo já consome `gestures[i][0]` por mão (`mediapipeTracker.ts`).
- **Decisão:** joinha = categoria `Thumb_Up` com `score ≥ 0,6`, sustentada por 3 quadros seguidos.

## R-004 — Intervalo de velocidade

- **Evidência:** a pinça produz `gain · pull` com `DEFAULT_SHOT = { gain: 5, minPull: 30, maxPull: 220 }`, ou seja, 150 a 1100 unid/s; o bot usa `gain · maxPull` (1100) como teto (`packages/marbles/src/bot/index.ts`). O estalo usava 300 a 1100.
- **Decisão:** velocidade = `gain·minPull + força · gain·(maxPull − minPull)`, derivada de `DEFAULT_SHOT` (150 a 1100). Mantém o teto do bot e o piso da pinça (FR-010).

## R-005 — Custo de duas mãos

- **Evidência:** a guitarra e o Arranha-Teia já usam `realTwoHandGestureLoader` (`numHands: 2`) no mesmo app. Não há medição registrada de custo por quadro.
- **Decisão:** usar o mesmo carregador; nenhuma afirmação de desempenho. A taxa de quadros é observada no painel de depuração e registrada na validação como observação (NFR-004).
