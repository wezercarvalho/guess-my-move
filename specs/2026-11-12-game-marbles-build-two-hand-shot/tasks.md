# Tarefas — 2026-11-12-game-marbles-build-two-hand-shot

## Convenções

- `[P]`: paralelizável sem conflito de arquivo, recurso ou dependência.
- `[US-nnn]`, `[FR-nnn]`, `[NFR-nnn]`: rastreabilidade.
- Uma tarefa só é marcada `[x]` após atender seu critério de conclusão.

## Fase 1 — Fundações: lateralidade no detector

- [x] T001 [FR-001] Escrever teste falhando em `apps/web/src/tracker/mediapipeTracker.test.ts`: `detectAll` devolve `handedness` de cada mão a partir de `result.handedness`
- [x] T002 [FR-001] Implementar `TrackedHand.handedness` opcional em `handTracker.ts` e a leitura em `mediapipeTracker.ts`; confirmar o teste passando
- [x] T003 [FR-002] Escrever teste falhando e implementar o conversor de rótulo para o lado do jogador (`MEDIAPIPE_LABEL_IS_MIRRORED`) em `apps/web/src/marbles/handInput.ts`
- [x] T004 [P] [FR-001] Atualizar `apps/web/src/test-utils/fakeHand.ts` com mãos simuladas por lado, altura, direção do indicador e gesto

## Fase 2 — Núcleo puro test-first (US-001, US-002, US-003)

- [x] T005 [US-001] [FR-003] [FR-004] [NFR-002] Escrever testes falhando de força em `packages/marbles/test/twoHand.test.ts`: faixa inferior 0%, superior 100%, contínua entre elas, tremor suavizado, mão ausente mantém o valor
- [x] T006 [US-002] [FR-005] Escrever testes falhando de direção: indicador para cima/esquerda na tela espelhada, dedo curto não atualiza, mão ausente mantém
- [x] T007 [US-003] [FR-007] [FR-008] [FR-009] Escrever testes falhando de disparo: joinha de qualquer mão, 3 quadros, valores travados 150 ms antes, sem direção ou força 0 não dispara, joinha mantido não repete, mesma lateralidade ignora o quadro
- [x] T008 [FR-010] Escrever teste falhando de `shotVelocity`: força 0+ → 150, força 1 → 1100, direção unitária preservada
- [x] T009 [NFR-002] Confirmar a falha esperada com `yarn workspace @guess-my-move/marbles test`
- [x] T010 [FR-003] [FR-004] [FR-005] [FR-007] [FR-008] [FR-009] [FR-010] [NFR-003] Implementar `packages/marbles/src/twoHand.ts` com `DEFAULT_TWO_HAND` e exportar em `index.ts`; confirmar testes passando

## Fase 3 — Integração na web (US-001 a US-004)

- [x] T011 [US-003] [FR-001] [FR-009] [FR-013] Escrever testes falhando em `marblesController.test.ts`: duas mãos simuladas definem força e direção, joinha dispara o vetor esperado, status explica o que falta, overlay recebe todas as mãos
- [x] T012 [FR-001] [FR-013] Reescrever `handInput.ts` para duas mãos e adaptar `marblesController.ts`, `marblesTypes.ts` e `useMarblesGame.ts` (carregador de duas mãos); confirmar testes passando
- [x] T013 [US-001] [US-004] [FR-006] [FR-011] [FR-012] Escrever testes falhando em `MarblesScreen.test.tsx`: barra de força com valor e aviso de mão ausente, sem seletor de pinça/estalo, `?shot=` ignorado, guia de três etapas, painel por mão
- [x] T014 [FR-006] [FR-012] Implementar `PowerMeter.tsx`, ajustes em `MarblesScreen.tsx`, `guideSteps.ts`, `ShotGuide.tsx`, `MarblesDebugPanel.tsx` e `marbles.css`; confirmar testes passando
- [x] T015 [FR-006] Ajustar `fieldView.ts` e `fieldView.test.ts`: seta pela direção e força das duas mãos, sem elástico da pinça

## Fase 4 — Remoção de pinça e estalo

- [x] T016 [FR-011] Remover `flick.ts`, o estalo de `aim/` e seus testes e fixtures do pacote; remover exportações e tipos órfãos na web (revisada pela CQ-007: a pinça fica)
- [x] T017 [FR-011] [SC-003] Verificar por busca que não restam referências funcionais ao estalo antigo em `apps/web/src/marbles` e no pacote; suíte verde

## Fase 5 — Estalo: punho fechado seguido de joinha (CQ-006)

- [x] T022 [US-003] [FR-014] [FR-015] Escrever testes falhando em `packages/marbles/test/twoHand.test.ts`: punho → joinha na mesma mão dispara no primeiro quadro, com valores de antes do punho; punho na outra mão, fora da janela, curto demais ou fora da vez não fazem estalo
- [x] T023 [FR-014] [FR-015] Implementar o estalo em `packages/marbles/src/twoHand.ts` e confirmar os testes passando
- [x] T024 [FR-014] [FR-012] Integrar na web: gatilho do último tiro na depuração, guia e testes de controlador e tela

## Fase final — Convergência

- [x] T018 [NFR-001] Confirmar `yarn contracts:check` e testes do cliente online inalterados (só o vetor de tiro trafega)
- [x] T019 [SC-002] [SC-003] Executar `yarn lint`, `yarn typecheck`, `yarn test`, `yarn build` e registrar em `validation.md`
- [ ] T020 [SC-001] [FR-002] [NFR-004] Demonstração com câmera real pelo maintainer: lateralidade, 10 tiros sem disparo acidental, observação de quadros; registrar em `validation.md`
- [x] T021 [SC-001] Reconciliar spec, plano, tarefas, implementação, catálogo e evidências
- [x] T026 [FR-006] CQ-008: remover as dicas vermelhas de posicionamento do guia (duas mãos e pinça) e ajustar `guideSteps.test.tsx`
- [x] T025 [FR-011] [SC-003] CQ-007: portar para a `main` atual mantendo a pinça; Duas mãos substitui o Estalo (alpha) no seletor, detector de uma mão na pinça e de duas nas duas mãos; suíte verde

## Cobertura

| Requisito | Tarefas                      | Evidência esperada                  |
| --------- | ---------------------------- | ----------------------------------- |
| FR-001    | T001, T002, T004, T011, T012 | testes do tracker e do controlador  |
| FR-002    | T003, T020                   | teste do conversor; câmera real     |
| FR-003    | T005, T010                   | `twoHand.test.ts`                   |
| FR-004    | T005, T010                   | `twoHand.test.ts`                   |
| FR-005    | T006, T010                   | `twoHand.test.ts`                   |
| FR-006    | T013, T014, T015             | testes de tela e campo              |
| FR-007    | T007, T010                   | `twoHand.test.ts`                   |
| FR-008    | T007, T010                   | `twoHand.test.ts`                   |
| FR-009    | T007, T010, T011             | núcleo e controlador                |
| FR-010    | T008, T010                   | `twoHand.test.ts`                   |
| FR-011    | T013, T016, T017, T025       | testes de tela e controlador; busca |
| FR-012    | T013, T014                   | teste de tela                       |
| FR-013    | T011, T012                   | teste do controlador                |
| FR-014    | T022, T023, T024             | `twoHand.test.ts`, testes da web    |
| FR-015    | T022, T023                   | `twoHand.test.ts`                   |
| NFR-001   | T018                         | `contracts:check`, testes online    |
| NFR-002   | T005, T009                   | testes puros                        |
| NFR-003   | T010                         | `DEFAULT_TWO_HAND`                  |
| NFR-004   | T020                         | observação registrada               |
| SC-001    | T020, T021                   | `validation.md`                     |
| SC-002    | T019                         | gates                               |
| SC-003    | T017, T019                   | busca e gates                       |

Somente referências presentes nas linhas formais de tarefa contam como cobertura.

## Dependências e paralelismo

- Fase 1 antes da Fase 3; T004 é paralelizável com T001–T003.
- Fase 2 independe da Fase 1 (pacote puro) e pode correr em paralelo.
- Fase 3 depende das Fases 1 e 2; Fase 4 só depois da Fase 3 verde.
- T020 depende do maintainer com câmera.

## Análise de consistência

- **Status:** aprovada
- **Revisor:** agente (Claude), sujeito ao Gate 2
- **Data:** `2026-11-12`
- **Lacunas:** nenhuma; cada FR, NFR e SC tem tarefa e evidência. A convenção de lateralidade (R-002) e o desempenho (NFR-004) só fecham com câmera real (T020).

## Gate 2 — Plano e tarefas aprovados

- **Status:** aprovado
- **Aprovador:** Robson
- **Data:** `2026-11-12`
- **Artefatos aprovados:** `research.md`, `plan.md`, `tasks.md`
- **Referência:** aprovação explícita do maintainer na sessão de 2026-11-12 ("aprovado, pode implementar e considere os próximos gates aprovados"); o Gate 3 foi autorizado antecipadamente, condicionado ao registro honesto das limitações (teste com câmera real, T020).
- **Exceções:** nenhuma
