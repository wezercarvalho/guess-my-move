# Validação da Teia Urbana

## Estado

- **Spec:** `spec.md`
- **Status:** em andamento
- **Constituição:** 1.0.0
- **Data:** 2026-12-02
- **Executor/revisor:** Codex
- **Commit:** `de2eab822a675330a12ee2b21fbdb378c9ecfdeb`

## Evidências por requisito

| Requisito | Tarefas    | Evidência                                                                                                                                                                                                                  | Resultado |
| --------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| FR-001    | T001, T002 | Testes de páginas e layout, testes do catálogo e navegação no Chromium.                                                                                                                                                    | PASS      |
| FR-002    | T001       | Regressão do valor inicial na interface e testes do motor para presença simultânea das duas mãos e teias independentes. O Chromium exercitou a alternativa por teclado.                                                    | PASS      |
| FR-003    | T002       | O Chromium criou uma sala, copiou o código, conectou dois jogadores, concluiu a preparação e iniciou a partida em 320, 390 e 1440 px. Os testes de integração cobrem pausa, reconexão e nova partida.                      | PASS      |
| FR-004    | T003       | Pacote entregue na conversa com capturas de desktop e celular, trechos numerados e comparativos com a revisão anterior `bb0f175`. O check obrigatório, o merge e a confirmação da revisão publicada completam a evidência. | Pendente  |

## Comandos executados

| Comando                                                                                                | Data       | Resultado | Evidência                                                 |
| ------------------------------------------------------------------------------------------------------ | ---------- | --------- | --------------------------------------------------------- |
| `yarn check:static`                                                                                    | 2026-12-02 | PASS      | Typecheck e lint.                                         |
| `yarn workspace @guess-my-move/web exec vitest run src/swing --testTimeout=20000`                      | 2026-12-02 | PASS      | 278 testes.                                               |
| `yarn workspace @guess-my-move/web exec vitest run src/swing/SwingScreen.test.tsx --testTimeout=20000` | 2026-12-02 | PASS      | 22 testes após preservar a regressão de direção do olhar. |
| `yarn workspace @guess-my-move/swing exec vitest run test/preparation.test.ts test/twoWebs.test.ts`    | 2026-12-02 | PASS      | 22 testes.                                                |
| `node --test apps/web/scripts/pages.test.mjs apps/web/scripts/swing-layout.test.mjs`                   | 2026-12-02 | PASS      | 16 testes.                                                |
| `yarn workspace @guess-my-move/web build`                                                              | 2026-12-02 | PASS      | Bundle e avisos de licença gerados.                       |

## Constitution Check final

O fluxo preserva a permissão da câmera e mantém seus quadros no navegador. O motor e o protocolo da sala permanecem os existentes. A ativação da câmera foi exercitada com fonte simulada e não mede precisão de gestos em hardware físico.

## Gate 3 — Convergência validada

- **Veredito:** aprovação proposta para o escopo da padronização.
- **Aprovador:** wezercarvalho (maintainer).
- **Data:** 2026-12-02.
- **Escopo proposto:** menu, cidades, preparação, jogo e cooperação.
- **Observações:** aceite condicionado ao merge após o check obrigatório. A confirmação da publicação é verificada no piloto.
