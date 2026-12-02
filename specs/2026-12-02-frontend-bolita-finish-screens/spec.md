---
id: 2026-12-02-frontend-bolita-finish-screens
title: Concluir a padronização visual da Bolita
slug: frontend-bolita-finish-screens
strategy: sdd
domain: frontend
capability: bolita
objective: finish-screens
summary: Padronizar sala online, partida, campo expandido e resultado da Bolita.
status: validating
owners:
    - wezercarvalho
reviewers: []
aliases:
    - padrão visual da partida da Bolita
code_paths:
    - apps/web/src/marbles/
    - apps/web/src/camera/
related_specs:
    - 2026-12-01-frontend-bolita-refine-preparation
supersedes: []
branch: feat/191-fechar-padrao-bolita
constitution_version: 1.0.0
created_at: 2026-12-02
updated_at: 2026-12-02
---

# Concluir a padronização visual da Bolita

A revisão da [issue #191](https://github.com/wezercarvalho/guess-my-move/issues/191) cobre os estados da Bolita após a preparação.

## Requisitos

- **FR-001:** A sala online prioriza convite, participantes e prontidão. O campo aparece quando a partida começa. Erros e reconexão ficam claros para os dois papéis.
- **FR-002:** Na partida, rodada, vez e tiros restantes ficam junto ao campo. Trocar de modo fica junto ao modo atual na partida local. A câmera e o guia permanecem acessíveis.
- **FR-003:** Expandir campo mantém a partida, a câmera e a proporção 4:3. Rodada, vez, tiros, controles de câmera e saída continuam acessíveis. Em celular na vertical, uma dica dispensável sugere a orientação horizontal sem impedi-lo de jogar.
- **FR-004:** O resultado destaca o desfecho e o histórico das rodadas. Ações locais e confirmação de revanche online seguem os contratos existentes.
- **FR-005:** A revisão registra estados em desktop e celular e os trechos de rolagem.

## Limites

Apresentação na entrada multipágina existente, sem alterar regras, conexão, coleta ou persistência de dados. Onboarding aprofundado em entrega posterior.
