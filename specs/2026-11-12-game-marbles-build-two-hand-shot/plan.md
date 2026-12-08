# Plano — 2026-11-12-game-marbles-build-two-hand-shot

## Resumo técnico

Um módulo puro novo no pacote `@guess-my-move/marbles` (`twoHand.ts`) traduz, quadro a quadro, as mãos rotuladas em força, direção e disparo. O detector do jogo passa a ser o reconhecedor de gestos para duas mãos e o contrato `TrackedHand` ganha a lateralidade opcional. A web troca o caminho do estalo em `MarblesHandInput` pela entrada de duas mãos, mostra uma barra de força e um guia de três etapas e remove o estalo; a pinça e o controlador de mira dela ficam como estão, e o detector é carregado para uma mão na pinça e duas no controle de duas mãos (CQ-007). O tiro continua sendo um vetor de velocidade, então partida, bot e online não mudam.

## Contexto técnico

- **Runtime/versões:** Node e Yarn 4.18.1 conforme `package.json`; React 19, Vite 8, TypeScript 7, Vitest; `@mediapipe/tasks-vision` 1.1.1.
- **Dependências:** nenhuma nova.
- **Provedores externos:** nenhum; inferência local no navegador.
- **Persistência:** não aplicável.
- **Testes:** Vitest (`yarn test`, `yarn workspace @guess-my-move/web test:marbles-controls`, `yarn workspace @guess-my-move/marbles test`), `yarn lint`, `yarn typecheck`, `yarn build`.
- **Restrições:** frames, landmarks e gestos não saem do navegador (NFR-001); limiares como constantes nomeadas (NFR-003).

## Constitution Check — pré-design

| Princípio/gate                       | Resultado | Evidência ou exceção                                                      |
| ------------------------------------ | --------- | ------------------------------------------------------------------------- |
| I. Intenção antes da implementação   | PASS      | Gate 1 aprovado em 2026-11-12; nenhum código escrito para esta spec.      |
| II. Uma fonte vigente                | PASS      | Decisões CQ-001 a CQ-005 incorporadas em `spec.md`.                       |
| III. Rastreabilidade                 | PASS      | Mapeamento de requisitos abaixo e cobertura em `tasks.md`.                |
| IV. Test-first e incremental         | PASS      | Lógica pura testada antes; cada tarefa comportamental começa por teste.   |
| V. Evidência honesta                 | PASS      | Convenção de lateralidade e desempenho dependem de câmera real (SC-001).  |
| VI. Fronteira, privacidade, segredos | PASS      | Sem carta, sem provedor; nada novo sai do navegador.                      |
| VII. Neutralidade                    | PASS      | Plano usa só fontes do repositório.                                       |
| VIII. Preservação                    | PASS      | Mudanças de visual e do overlay já na branch são preservadas e separadas. |

## Pesquisa e decisões

- `research.md` — lateralidade por `result.handedness` com rótulo invertido por imagem não espelhada (R-001, R-002); joinha `Thumb_Up` ≥ 0,6 por 3 quadros (R-003); velocidade 150–1100 derivada de `DEFAULT_SHOT` (R-004); mesmo carregador de duas mãos já usado por guitarra e Arranha-Teia (R-005).

## Estrutura afetada

```text
packages/marbles/src/twoHand.ts            (novo) tradução pura das duas mãos
packages/marbles/test/twoHand.test.ts      (novo)
packages/marbles/src/index.ts              exporta twoHand; deixa de exportar o estalo
packages/marbles/src/flick.ts              (removido)
packages/marbles/src/aim/index.ts          só a pinça (sem observeFlick)
packages/marbles/test/flick*, fixtures/flick-sessions.ts (removidos)
apps/web/src/tracker/handTracker.ts         TrackedHand.handedness opcional
apps/web/src/tracker/mediapipeTracker.ts    lê result.handedness
apps/web/src/marbles/handInput.ts           pinça ou duas mãos
apps/web/src/marbles/marblesController.ts   ShotControl pinch | twoHand, detectAll, snapshot com força/direção/mãos
apps/web/src/marbles/marblesTypes.ts        AimView pinça | duas mãos; tipos do estalo removidos
apps/web/src/marbles/useMarblesGame.ts      carregador de uma ou duas mãos
apps/web/src/marbles/MarblesSetup.tsx       seletor Pinça | Duas mãos
apps/web/src/marbles/MarblesPlayfield.tsx   barra de força ao lado do campo
apps/web/src/marbles/PowerMeter.tsx         (novo) barra de força acessível
apps/web/src/marbles/guideSteps.ts, ShotGuide.tsx, MarblesDebugPanel.tsx
apps/web/src/marbles/fieldView.ts           seta pela direção e força das duas mãos
apps/web/src/marbles/marbles.css
apps/web/src/test-utils/fakeHand.ts         mãos simuladas com lateralidade, altura, indicador e joinha
```

## Design

### Componentes e responsabilidades

- **`createTwoHandShot(config?)`** (pacote, puro): recebe por quadro `{ hands: LabeledHand[], aspect, nowMs, armed }`, onde `LabeledHand = { side: 'left' | 'right', landmarks, gesture }` já no ponto de vista do jogador. Devolve `{ power, direction, leftVisible, rightVisible, missing, fired }`.
    - **Força (FR-003, FR-004):** altura = média de y dos landmarks 0, 5, 9, 13, 17 (palma, estável com dedos fechando). `raw = clamp((bottom − y)/(bottom − top), 0, 1)` com `bottom = 0,8`, `top = 0,2`; suavização exponencial com `alpha = 0,35`.
    - **Direção (FR-005):** vetor do landmark 5 (base do indicador) ao 8 (ponta), com `dx` multiplicado por `−aspect` (espelho e proporção) e `dy` inalterado; atualiza só se o comprimento ≥ 0,6 · distância pulso→base do médio (edge case do dedo apontando para a câmera).
    - **Histórico e trava (FR-008):** guarda os valores dos últimos 250 ms; no primeiro quadro com joinha, trava os valores de 150 ms antes (ou o mais antigo disponível).
    - **Disparo (FR-007, FR-009):** `Thumb_Up` com score ≥ 0,6 em qualquer mão por 3 quadros seguidos com `armed = true` → `fired = { power, direction }` uma vez; sem direção lida na vez → `missing = 'direction'`; força travada 0 → `missing = 'power'`. Re-arma só depois de um quadro sem joinha em nenhuma mão (edge case do joinha mantido).
    - **Mesma lateralidade em duas mãos:** força e direção do quadro ignoradas.
    - `resetTurn()` limpa direção, trava e contagem e exige soltar o joinha; a força se mantém.
- **`shotVelocity(direction, power, shot = DEFAULT_SHOT)`** (pacote): velocidade 150–1100 (FR-010).
- **Tracker (FR-001, FR-002):** `TrackedHand.handedness?: 'Left' | 'Right'` (rótulo bruto do MediaPipe). A web converte para `side` com a constante `MEDIAPIPE_LABEL_IS_MIRRORED = true` (R-002).
- **`MarblesTwoHandInput`** (web): converte `TrackedHand[]` em `LabeledHand[]`, chama o módulo puro, guarda a visão da mira e devolve o vetor de tiro quando dispara.
- **`PowerMeter`** (web): `role="meter"`, `aria-valuenow` 0–100, rótulo "Força", estado "mão esquerda fora da câmera" (FR-006).
- **Campo:** a seta usa a direção e a força atuais (`AimView = { direction, power }`); some o elástico da pinça.
- **Guia (US-004):** etapas "Levante ou abaixe a mão esquerda para a força", "Aponte com o indicador da direita", "Faça joinha 👍 para soltar"; etapa atual pelo estado lido.
- **Depuração (FR-012):** por mão: visível, lateralidade, gesto e score; força bruta/suavizada e direção.
- **Overlay (FR-013):** `drawHands` com todas as mãos do quadro.

### Contratos e dados

- `TrackedHand` ganha campo opcional: outros jogos continuam compatíveis.
- O protocolo online e `MatchSession` recebem o mesmo vetor `Vec`; nenhum contrato de servidor muda (`contracts:check` confirma).
- `?shot=` antigo é ignorado (US-004 #2): `shotControlFromSearch` é removido.

### Fluxo

1. A cada quadro novo: `detectAll` → rótulo → `createTwoHandShot.update` com `armed = vez do jogador e bolinhas paradas`.
2. A tela mostra barra, seta e etapa; o painel mostra os números.
3. No disparo: `shotVelocity` → mesmo caminho de tiro de hoje (local ou online) → `resetTurn()`.
4. Falha do detector: mesmo tratamento atual (alerta e status).

## Mapeamento de requisitos

| Requisito | Abordagem                                         | Evidência planejada                                   |
| --------- | ------------------------------------------------- | ----------------------------------------------------- |
| FR-001    | `handedness` no tracker; carregador de duas mãos  | `mediapipeTracker.test.ts`, `useMarblesGame`          |
| FR-002    | constante de inversão de rótulo                   | teste do conversor; SC-001 com câmera                 |
| FR-003    | faixa 0,8→0,2 da altura da palma                  | `twoHand.test.ts` (US-001 #1–#3)                      |
| FR-004    | suavização exponencial                            | `twoHand.test.ts` (tremor não oscila mais que 2 p.p.) |
| FR-005    | vetor base→ponta do indicador, espelhado          | `twoHand.test.ts` (US-002 #1, #2)                     |
| FR-006    | `PowerMeter` + seta + avisos de mão ausente       | `MarblesScreen.test.tsx`, `fieldView.test.ts`         |
| FR-007    | `Thumb_Up` ≥ 0,6 × 3 quadros, uma vez por vez     | `twoHand.test.ts` (US-003 #1, #5)                     |
| FR-008    | histórico de 250 ms, trava 150 ms antes           | `twoHand.test.ts` (US-003 #2)                         |
| FR-009    | `missing` + mensagem de status                    | `twoHand.test.ts`, `marblesController.test.ts`        |
| FR-010    | `shotVelocity` a partir de `DEFAULT_SHOT`         | `twoHand.test.ts`                                     |
| FR-011    | estalo removido; Duas mãos estável; pinça mantida | `MarblesScreen.test.tsx`, `marblesController.test.ts` |
| FR-012    | painel por mão                                    | `MarblesScreen.test.tsx`                              |
| FR-013    | `drawHands` com todas as mãos                     | `marblesController.test.ts`                           |
| NFR-001   | nenhum dado novo no cliente online                | `multiplayerClient.test.ts` inalterado; revisão       |
| NFR-002   | módulo puro                                       | `twoHand.test.ts` sem DOM                             |
| NFR-003   | `DEFAULT_TWO_HAND` com todas as constantes        | revisão; validação registra valores                   |
| NFR-004   | observação de quadros no painel                   | `validation.md`                                       |

## Estratégia test-first

1. Testes de `twoHand.test.ts` falhando por módulo inexistente;
2. implementação mínima do módulo puro;
3. testes passando no pacote;
4. integração: tracker, entrada da web, controlador, tela, guia, depuração, com testes de tela escritos antes;
5. demonstração: teste com câmera real pelo maintainer (SC-001), mais observação de quadros;
6. refatoração e remoção de pinça/estalo com a suíte verde.

## Adendo — estalo (CQ-006, FR-014, FR-015)

- **Detecção por lado:** o núcleo guarda, por mão (`left`/`right`), quantos quadros seguidos o gesto `Closed_Fist` (score ≥ 0,6) aparece, o instante do último quadro de punho e a trava (`lockBackMs` antes do primeiro quadro do punho).
- **Disparo:** com o punho sustentado por `fistFrames` = 2 quadros e a vez armada, o primeiro quadro com `Thumb_Up` na mesma mão até `snapWindowMs` = 600 ms depois do último quadro de punho dispara com a trava do punho. O joinha simples segue com 3 quadros e trava no início do joinha.
- **Leitura:** `TwoHandFire.trigger` = `'thumb' | 'snap'`; a depuração mostra o gatilho do último tiro e o guia cita o estalo.
- **Constantes novas em `DEFAULT_TWO_HAND`:** `fistGesture`, `fistFrames`, `snapWindowMs`.

## Riscos, rollout e rollback

| Risco                                       | Mitigação                                   | Rollback/contingência                    |
| ------------------------------------------- | ------------------------------------------- | ---------------------------------------- |
| Lateralidade invertida na câmera real       | Constante única + painel mostra a mão lida  | Trocar a constante                       |
| Joinha confundido com mão fechando          | Score mínimo, 3 quadros, trava 150 ms antes | Ajustar constantes em `DEFAULT_TWO_HAND` |
| Faixas de altura desconfortáveis            | Constantes nomeadas                         | Ajustar após SC-001                      |
| Queda de quadros com duas mãos              | Mesmo carregador já usado em dois jogos     | Registrar; abrir spec de desempenho      |
| Remoção da pinça/estalo quebra testes/specs | Remoção na última fase, com suíte verde     | Reverter os commits da fase de remoção   |

## Constitution Check — pós-design

| Princípio/gate                       | Resultado | Evidência ou exceção                                      |
| ------------------------------------ | --------- | --------------------------------------------------------- |
| I. Intenção antes da implementação   | PASS      | Implementação aguarda o Gate 2.                           |
| III. Rastreabilidade                 | PASS      | Todo FR/NFR mapeado acima e em `tasks.md`.                |
| IV. Test-first e incremental         | PASS      | Cada fase começa por teste falhando; remoção por último.  |
| V. Evidência honesta                 | PASS      | Lateralidade e desempenho só afirmados após câmera real.  |
| VI. Fronteira, privacidade, segredos | PASS      | Contrato online inalterado; landmarks ficam no navegador. |

## Complexidade e desvios

| Necessidade   | Impacto | Alternativa mais simples rejeitada | Aprovação |
| ------------- | ------- | ---------------------------------- | --------- |
| Nenhum desvio | —       | —                                  | —         |
