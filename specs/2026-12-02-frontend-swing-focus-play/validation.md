# Validação da partida e calibragem da Teia Urbana

## Estado

- **Spec:** `spec.md`
- **Status:** em andamento
- **Constituição:** 1.0.0
- **Data:** 2026-12-02
- **Executor/revisor:** Codex
- **Commit:** `cd9540a1b48408c2c5861507addbe1b27fb784fc`

## Evidências por requisito

| Requisito | Tarefas    | Evidência                                                                                                                                                                                                | Resultado |
| --------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| FR-001    | T001       | O Chromium conferiu largura do palco, expansão e Escape em desktop, retrato e paisagem. Em retrato, a dica pôde ser dispensada. O teste de mira cobre agrupamento e alvos distintos.                     | PASS      |
| FR-002    | T002       | O Chromium percorreu posição inicial, movimentos do rosto, palmas, positivo, abertura e entrada explícita com leituras simuladas. Também conferiu as opções de uma mão e teclado e a permissão recusada. | PASS      |
| FR-003    | T001, T002 | Testes conferem controles ocultos, ajuda, estabilidade do canvas e do vídeo. O Chromium conferiu dois clientes do cooperativo, expansão na mesma sessão, prévia em jogo e retorno à calibragem.          | PASS      |
| FR-004    | T003       | Capturas de implementação reunidas com trechos numerados. O check obrigatório, o merge e a confirmação da revisão publicada completam a evidência.                                                       | Pendente  |

## Comandos executados

| Comando                                                                                                                             | Data       | Resultado | Evidência                                            |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------- | ---------------------------------------------------- |
| `yarn check:static`                                                                                                                 | 2026-12-02 | PASS      | Typecheck e lint.                                    |
| `yarn workspace @guess-my-move/web exec vitest run src/swing --testTimeout=20000`                                                   | 2026-12-02 | PASS      | 278 testes na implementação da partida e calibragem. |
| `yarn workspace @guess-my-move/web exec vitest run src/swing/reticle.test.ts src/swing/swingController.test.ts --testTimeout=20000` | 2026-12-02 | PASS      | 25 testes no refinamento das miras e do controlador. |
| `node --test apps/web/scripts/swing-layout.test.mjs`                                                                                | 2026-12-02 | PASS      | Seis verificações de layout.                         |
| `yarn workspace @guess-my-move/web build`                                                                                           | 2026-12-02 | PASS      | Bundle web e avisos de licença gerados.              |

## Constitution Check final

A autorização da câmera continua a partir de uma ação do jogador. O fluxo preserva a mesma stream de prévia e não registra mídia nem altera contratos de rede. As demonstrações usam vídeo de teste e geometrias simuladas. A experiência com uma câmera física será exercitada pelo mantenedor no piloto.

## Gate 3 — Convergência validada

- **Veredito:** aprovação proposta para o escopo da revisão.
- **Aprovador:** wezercarvalho (maintainer).
- **Data:** 2026-12-02.
- **Escopo proposto:** apresentação da partida, calibragem guiada, ajustes e controles ocultos.
- **Observações:** aceite condicionado ao merge após o check obrigatório. Conferir a publicação no piloto.
