# Validação

## Estado

- **Spec:** [spec.md](spec.md)
- **Status:** aprovado sob condição dos checks finais e do merge pelo mantenedor
- **Constituição:** 1.0.0
- **Data:** 2026-12-01
- **Executor/revisor:** Codex, com verificação remota do GitHub Actions
- **Commit:** base `95ec4b780416c99f13a412450bbc019422150849` e revisão candidata informativa `40c63fdc44939c732215be4a52e03d803629f8ec`. O check obrigatório da PR comprova a execução na revisão que promove o limiar.

## Linha de base

Medição em Linux com Node 26.13.1, Vitest 5.0.5 e V8. A revisão contém o comando e os manifests de instrumentação. As fontes e os testes dos workspaces correspondem à base `95ec4b7`.

| Workspace | Statements | Branches | Funções | Linhas |
| --------- | ---------- | -------- | ------- | ------ |
| core      | 97.25%     | 90.98%   | 100%    | 98.17% |
| guitar    | 97.56%     | 90.75%   | 98.33%  | 99.31% |
| marbles   | 93.12%     | 87.2%    | 92.56%  | 95.92% |
| swing     | 95.69%     | 88.91%   | 92.85%  | 97.13% |
| server    | 93.82%     | 88.85%   | 98.81%  | 94.72% |
| web       | 82.1%      | 80.88%   | 82.16%  | 83.58% |

O relatório V8 mede código TypeScript e TSX em `src/`. Testes de scripts Node e exercícios com webcam física ficam fora do denominador. O gate exige 80% nas quatro métricas por workspace, conforme a [política de qualidade](../../docs/development-context/quality/quality-gates.md#cobertura-dos-workspaces).

## Evidência de promoção

1. Execução experimental no container com o Node fixado, build dos workspaces e o comando de cobertura. Resultados na tabela acima.
2. [Primeira execução informativa no GitHub Actions](https://github.com/wezercarvalho/guess-my-move/actions/runs/46592465349/attempts/1), com o lockfile corrigido e a revisão candidata `40c63fd`.
3. [Segunda execução informativa no GitHub Actions](https://github.com/wezercarvalho/guess-my-move/actions/runs/46592465349/attempts/2), na mesma revisão para verificar a repetibilidade. As duas execuções do CI geraram relatórios dos seis workspaces e verificaram os gates de código, segurança e governança.

Uma execução local do core com o limite de linhas elevado deliberadamente para 100% retornou erro de cobertura após os oito arquivos de testes passarem. O Vitest indicou a métrica, os 98,17% atingidos e o limite solicitado.

## Evidências por requisito

| Requisito | Tarefas    | Evidência                                                                                                                                                                                                                                       | Resultado |
| --------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| FR-001    | T001, T003 | Relatórios V8 dos seis workspaces com `yarn test:coverage`.                                                                                                                                                                                     | PASS      |
| FR-002    | T001, T004 | Medição registrada acima e promoção documentada, incluindo três execuções verdes e a meta de 80%.                                                                                                                                               | PASS      |
| FR-003    | T002       | Instalação imutável com a política candidata, sem exceções de scripts. Auditoria da base detectou GHSA-v775-f652-7rv6 em engine.io 6.6.11. Após atualizar a resolução compatível para 6.6.13, as auditorias de dependências e runtime passaram. | PASS      |
| FR-004    | T003, T004 | Nome, configuração e escopos do gate preservados, com 268 testes de tooling locais. Os checks do PR verificam a revisão candidata.                                                                                                              | PASS      |

## Harness de desenvolvimento

O Harness Score 1.12.1 registrou 57/105, nível L1, antes e depois. Dimensões em pontos obtidos: contexto 9/20, skills 0/17, hooks de agentes 0/14, feedback 20/20, CI 8/14 e higiene 20/20. O scanner não reconhece lint e typecheck dentro de `yarn check:all`; eles constam do script e do job de código. O hook Git de pré-push foi instalado no clone de trabalho e a sua seleção é coberta por testes. O gateway direciona para a política de cobertura e para a evidência de mudanças com câmera real.

## Gate 3 — Convergência validada

- **Veredito:** aprovado
- **Aprovador:** wezercarvalho (maintainer, efetivado no merge)
- **Data:** 2026-12-01
- **Escopo aprovado:** FR-001 a FR-004 e SC-001 a SC-003.
- **Riscos aceitos:** nenhum risco bloqueador identificado. A cobertura automatizada mede código, e as mudanças de visão computacional continuam exigindo a evidência aplicável.
- **Observações:** veredito proposto. O aceite depende dos checks da revisão final e do merge da PR na main pelo mantenedor.
