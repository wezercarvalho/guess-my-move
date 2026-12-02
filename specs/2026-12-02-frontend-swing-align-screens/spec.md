---
id: 2026-12-02-frontend-swing-align-screens
title: Padronizar as telas da Teia Urbana
slug: frontend-swing-align-screens
strategy: sdd
domain: frontend
capability: swing
objective: align-screens
summary: Aplicar o design system à Teia Urbana e iniciar a preparação com duas mãos.
status: implementing
owners:
    - wezercarvalho
reviewers: []
aliases:
    - padrão visual da Teia Urbana
code_paths:
    - apps/web/
related_specs:
    - 2026-12-02-frontend-bolita-finish-screens
supersedes: []
branch: feat/191-padronizar-teia-urbana
constitution_version: 1.0.0
created_at: 2026-12-02
updated_at: 2026-12-02
---

# Padronizar as telas da Teia Urbana

A [issue #191](https://github.com/wezercarvalho/guess-my-move/issues/191) inclui a adoção do design system na Teia Urbana.

- **FR-001:** Menu, escolha de cidade, jogo e cooperação usam o cabeçalho, superfícies, controles e estados do design system em desktop e celular.
- **FR-002:** Duas mãos é a opção inicial nos controles de câmera. Uma mão e teclado continuam disponíveis. A preparação reflete a configuração atual e preserva o consentimento da câmera.
- **FR-003:** A sala cooperativa destaca convite, prontidão, conexão, objetivos e nova partida. A partida destaca o cenário e a próxima ação. A calibração e a recuperação mantêm os comandos existentes.
- **FR-004:** A revisão entrega um pacote de capturas com variantes e trechos de rolagem. A versão integrada passa pelo fluxo de publicação e é conferida no piloto.

Preservar regras de movimento, modelos, detecção, permissões e protocolo.
