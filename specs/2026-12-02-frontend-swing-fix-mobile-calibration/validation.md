# Validação da calibragem móvel

## Estado

- **Spec:** `spec.md`
- **Status:** em andamento
- **Constituição:** 1.0.0
- **Data:** 2026-12-02
- **Executor/revisor:** Codex
- **Commit:** `633d4b892c4c4ac1c94dea5dd390c41ef41ffedf`

## Evidências por requisito

| Requisito | Tarefas    | Evidência                                                                                                                                                                                                         | Resultado |
| --------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| FR-001    | T001       | Em Chromium com DPR 3, a distância entre uma marca sintética no vídeo e o ponto desenhado passou de 25,27 px CSS com o recorte anterior a 0,03 px em retrato e 0,05 px em paisagem com o encaixe compartilhado.   | PASS      |
| FR-002    | T002       | Testes verificam as palmas válidas, abandono breve do enquadramento, conclusão sem positivo e retomada após tocar em Entrar. O percurso foi exercitado no Chromium com leituras simuladas em 390 e 1280 px.       | PASS      |
| FR-003    | T001, T002 | O Chromium verificou o botão visível sem rolagem nos dois jogos em 320 × 568, 390 × 844, 844 × 390 e 1280 × 800. Os comandos do rosto estão acima da prévia e alinhados no mesmo eixo horizontal.                 | PASS      |
| FR-004    | T003       | Testes de regressão falharam na base, e foram produzidas capturas sintéticas. O check obrigatório e o piloto completam a evidência de entrega. O reconhecimento com câmera física depende do teste do mantenedor. | Pendente  |

## Comandos executados

- `yarn workspace @guess-my-move/swing exec vitest run test/preparation.test.ts` em 2026-12-02. PASS com 9 testes.
- `yarn workspace @guess-my-move/web exec vitest run src/swing/SwingScreen.test.tsx src/swing/SwingApp.test.tsx src/swing/swingController.test.ts src/marbles/MarblesScreen.test.tsx src/camera/CameraPanel.test.tsx src/round/handOverlay.test.ts --testTimeout=20000` em 2026-12-02. PASS com 92 testes na rodada direcionada.
- `node --test apps/web/scripts/swing-layout.test.mjs` em 2026-12-02. PASS com 7 testes.
- `yarn check:static` em 2026-12-02. PASS na verificação local.
- `yarn workspace @guess-my-move/web smoke:swing-preparation` em 2026-12-02. PASS no build com ativação, câmera sintética, teclado e dois clientes do cooperativo.

## Constitution Check final

O navegador continua responsável pelo consentimento. O indicador e a interrupção da câmera permanecem acessíveis. A experiência medida usou vídeo e leituras simuladas. A medição de alinhamento compara pixels no navegador e não mede a precisão do detector.

## Gate 3 — Convergência validada

- **Veredito:** aprovação proposta para o ajuste de geometria e do fluxo de calibragem.
- **Aprovador:** wezercarvalho (maintainer).
- **Data:** 2026-12-02.
- **Escopo proposto:** alinhamento na Bolita e calibragem e ativação nas duas entradas afetadas.
- **Observações:** integração condicionada ao check obrigatório e publicação conferida no piloto.
