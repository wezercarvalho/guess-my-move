---
id: 2026-12-02-frontend-swing-focus-play
title: Dar destaque à partida e guiar a calibragem da Teia Urbana
slug: frontend-swing-focus-play
strategy: sdd
domain: frontend
capability: swing
objective: focus-play
summary: Ampliar a cidade e orientar a calibragem de rosto e mãos antes da partida.
status: implementing
owners:
    - wezercarvalho
reviewers: []
aliases:
    - calibragem guiada da Teia Urbana
code_paths:
    - apps/web/
related_specs:
    - 2026-12-02-frontend-swing-align-screens
supersedes: []
branch: feat/191-refinar-partida-calibragem-teia
constitution_version: 1.0.0
created_at: 2026-12-02
updated_at: 2026-12-02
---

# Dar destaque à partida e guiar a calibragem da Teia Urbana

A [issue #191](https://github.com/wezercarvalho/guess-my-move/issues/191) reúne a padronização dos jogos.

- **FR-001:** Durante o jogo, a cidade ocupa a largura disponível, com HUD compacto, ajuda contextual, ajuste de expansão reversível e recomendação dispensável de girar o celular em retrato.
- **FR-002:** Rosto e duas mãos são o padrão. A calibragem distingue rosto, mãos e confirmação, indica posição e reconhecimento junto à prévia, oferece uma mão e teclado e permite entrar após concluir. Permissão e recuperação da câmera ficam junto à prévia.
- **FR-003:** Ajustes reúne câmera, recalibragem e reinício aplicável. Direção do olhar, sensibilidade e controle ocular experimental ficam ocultos. Como jogar e os atalhos continuam acessíveis. A preparação e a expansão preservam o cenário montado e a sessão cooperativa.
- **FR-004:** Entregar evidência em desktop, celular e paisagem, incluindo etapas e rolagem, com check obrigatório e publicação verificada no piloto.

Preservar física, detecção, gestos, contratos e o processamento local.
