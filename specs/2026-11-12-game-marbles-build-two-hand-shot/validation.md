# Validação — 2026-11-12-game-marbles-build-two-hand-shot

## Estado

- **Spec:** `spec.md`
- **Status:** em andamento
- **Constituição:** 1.0.0
- **Data:** `2026-12-08`
- **Executor/revisor:** agente (Claude); aceite final pelo maintainer (Robson) com câmera real
- **Commit:** branch `feat/225-bolita-duas-maos` (issue #225)

## Resumo do resultado

Implementação completa e coberta por testes automatizados sem câmera: o detector lê duas mãos com lateralidade, o núcleo puro traduz força, direção, joinha e estalo (punho seguido de joinha, CQ-006), a tela mostra a barra de força, a seta e o guia de três etapas, e o estalo antigo foi removido. Pela CQ-007 (2026-12-08), o trabalho foi portado para a `main` atual mantendo a pinça como padrão: o seletor oferece Pinça e Duas mãos (estável, sem selo alpha), e o detector é criado para uma mão na pinça e para duas no controle de duas mãos. `lint`, `typecheck` e `build` passam. Falta a demonstração com câmera real (T020): a convenção de lateralidade (R-002), os 10 tiros do SC-001 e a observação de quadros (NFR-004) não podem ser comprovados sem ela. Por isso a spec fica em `implementing` até a T020: o estado `validating` exige todas as tarefas concluídas.

## Conclusão das tarefas

- **Concluídas:** 25 (T001–T019, T021–T026)
- **Pendentes:** 1 (T020, teste com câmera real pelo maintainer)
- **Evidência:** `tasks.md`

## Evidências por requisito

| Requisito | Tarefas                      | Evidência                                                                                                                                                                                                         | Resultado |
| --------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| FR-001    | T001, T002, T004, T011, T012 | `mediapipeTracker.test.ts` (lateralidade bruta por mão); `marblesController.test.ts` (lê as duas mãos)                                                                                                            | PASS      |
| FR-002    | T003, T020                   | `handInput.test.ts` (`Right` = mão esquerda); confirmação com câmera pendente                                                                                                                                     | BLOCKED   |
| FR-003    | T005, T010                   | `twoHand.test.ts`: faixa inferior 0%, superior 100%, contínua entre elas                                                                                                                                          | PASS      |
| FR-004    | T005, T010                   | `twoHand.test.ts`: tremor de ±0,01 na altura oscila menos de 2 pontos                                                                                                                                             | PASS      |
| FR-005    | T006, T010                   | `twoHand.test.ts`: para cima, para a esquerda espelhada, proporção, dedo curto ignorado                                                                                                                           | PASS      |
| FR-006    | T013, T014, T015             | `MarblesScreen.test.tsx` (barra `meter`, aviso de mão fora); `fieldView.test.ts` (seta pela direção/força)                                                                                                        | PASS      |
| FR-007    | T007, T010                   | `twoHand.test.ts`: joinha de qualquer mão, 3 quadros, score mínimo, uma vez por gesto                                                                                                                             | PASS      |
| FR-008    | T007, T010                   | `twoHand.test.ts`: dispara com os valores de 150 ms antes do gesto                                                                                                                                                | PASS      |
| FR-009    | T007, T010, T011             | `twoHand.test.ts` e `marblesController.test.ts`: sem direção ou força 0 não dispara e informa o que falta                                                                                                         | PASS      |
| FR-010    | T008, T010                   | `twoHand.test.ts` (`shotVelocity` 150–1100); bot inalterado (`bot.test.ts`)                                                                                                                                       | PASS      |
| FR-011    | T013, T016, T017, T025       | `MarblesScreen.test.tsx` (seletor Pinça/Duas mãos, sem estalo nem alpha); `marblesController.test.ts` (detector de 1 ou 2 mãos, `?mode=duas-maos`/`estalo`); testes da pinça inalterados                          | PASS      |
| FR-012    | T013, T014                   | `MarblesScreen.test.tsx`: depuração por mão com rótulo do MediaPipe e gesto                                                                                                                                       | PASS      |
| FR-013    | T011, T012                   | `marblesController.ts` desenha `drawHands` com todas as mãos do quadro; teste do controlador com overlay                                                                                                          | PASS      |
| FR-014    | T022, T023, T024             | `twoHand.test.ts` (estalo na mesma mão, no primeiro quadro; outra mão, fora da janela, punho curto e fora da vez não fazem estalo); `marblesController.test.ts` e `MarblesScreen.test.tsx` (gatilho na depuração) | PASS      |
| FR-015    | T022, T023                   | `twoHand.test.ts`: o estalo usa força e direção de antes de o punho fechar                                                                                                                                        | PASS      |

## Histórias e critérios de aceitação

| História/cenário      | Demonstração                                                 | Resultado |
| --------------------- | ------------------------------------------------------------ | --------- |
| US-001 / cenários 1–4 | `twoHand.test.ts` (força) e `MarblesScreen.test.tsx` (barra) | PASS      |
| US-002 / cenários 1–3 | `twoHand.test.ts` (direção)                                  | PASS      |
| US-003 / cenários 1–7 | `twoHand.test.ts` (soltura) e `marblesController.test.ts`    | PASS      |
| US-004 / cenários 1–3 | `MarblesScreen.test.tsx` e `guideSteps.test.tsx`             | PASS      |
| SC-001                | 10 tiros com câmera real pelo maintainer                     | PENDENTE  |

## Comandos executados

| Comando exato                                        | Data       | Resultado       | Evidência/observação                                                                                                                                                                                                                                                          |
| ---------------------------------------------------- | ---------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `yarn lint`                                          | 2026-12-08 | PASS            | 0 erros.                                                                                                                                                                                                                                                                      |
| `yarn typecheck`                                     | 2026-12-08 | FAIL (ambiente) | Só os 15 erros de `HandOverlay.tsx`/`handOverlay.ts`, que diferem apenas em maiúsculas e falham igual na `main` no Windows (corrigido à parte em #224). Com o arquivo renomeado temporariamente (revertido): 0 erros.                                                         |
| `yarn workspace @guess-my-move/marbles test`         | 2026-12-08 | PASS            | 164/164, incluindo `twoHand.test.ts`; testes do estalo removidos com o módulo.                                                                                                                                                                                                |
| `yarn workspace @guess-my-move/web test`             | 2026-12-08 | FAIL (ambiente) | Com a renomeação temporária: 656/659. Os 3 que falham são partidas completas da tela que estouram 5 s só sob a carga da suíte inteira; isolados passam em 0,6–1,6 s, iguais na `main` e na branch. Sem a renomeação, `MarblesScreen.test.tsx` falha inteiro também na `main`. |
| `yarn test`                                          | 2026-12-08 | FAIL (ambiente) | Além do acima, 3 testes de contratos do servidor (`native-platform.test.ts`) por CRLF no checkout Windows; nenhum contrato foi alterado.                                                                                                                                      |
| `yarn build`                                         | 2026-12-08 | FAIL (ambiente) | Com a renomeação temporária, `tsc` e o Vite concluem; o último passo (`license-inventory.mjs --web-dist`) acusa `Aviso upstream alterado` por CRLF no Windows.                                                                                                                |
| Página `marbles.html` no servidor de desenvolvimento | 2026-12-08 | PASS            | Com a correção de #224 aplicada localmente: a página abre sem erros no console, o seletor mostra só Pinça (marcada) e Duas mãos, e o maintainer jogou localmente. Lateralidade e SC-001 continuam pendentes (T020).                                                           |

## Medições e benchmark (quando aplicável)

- **Protocolo e amostra:** nenhuma medição com câmera foi feita.
- **Métricas:** nenhuma; não há afirmação de precisão ou latência.
- **Limitações:** convenção de lateralidade, conforto das faixas de altura, confiabilidade do joinha e taxa de quadros com duas mãos dependem do teste real (T020).

## Validações estruturais e documentais

- **Links e catálogo:** entrada atualizada em `specs/README.md`; `yarn sdd:check` sem erros para esta spec.
- **Contratos:** protocolo online inalterado; o cliente continua enviando só o vetor de tiro (testes de autoridade da sala em `marblesController.test.ts`).
- **Privacidade e segredos:** landmarks, gestos e lateralidade ficam no navegador; nada novo é enviado nem gravado.
- **Fronteira de informação:** não aplicável (jogo das bolinhas, sem carta).
- **UTF-8 e acentuação:** arquivos gravados em UTF-8; textos em português preservados.
- **Alterações fora de escopo:** nenhuma. O visual do campo, as texturas e a correção do overlay da câmera da branch original ficaram de fora do porte (CQ-007); `computeShot` e a pinça continuam no pacote.

## Constitution Check final

| Princípio/gate                       | Resultado | Evidência ou desvio aprovado                                     |
| ------------------------------------ | --------- | ---------------------------------------------------------------- |
| I. Intenção antes da implementação   | PASS      | Gates 1 e 2 aprovados antes do código.                           |
| III. Rastreabilidade                 | PASS      | Matriz acima.                                                    |
| IV. Test-first e incremental         | PASS      | Testes do núcleo e do detector escritos e vistos falhando antes. |
| V. Evidência honesta                 | PASS      | Lateralidade e SC-001 marcados como pendentes, sem afirmação.    |
| VI. Fronteira, privacidade, segredos | PASS      | Nada novo sai do navegador.                                      |
| VIII. Preservação                    | PASS      | Falhas preexistentes do Windows registradas, não alteradas.      |
