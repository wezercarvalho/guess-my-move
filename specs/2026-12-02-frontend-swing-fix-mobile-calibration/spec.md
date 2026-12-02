---
id: 2026-12-02-frontend-swing-fix-mobile-calibration
title: Corrigir a calibragem móvel e o alinhamento da câmera
slug: frontend-swing-fix-mobile-calibration
strategy: sdd
domain: frontend
capability: swing
objective: fix-mobile-calibration
summary: Alinhar a prévia da Bolita e simplificar o início da Teia Urbana.
status: validating
owners:
    - wezercarvalho
reviewers: []
aliases:
    - calibragem no celular
code_paths:
    - apps/web/
    - packages/swing/
related_specs:
    - 2026-12-02-frontend-swing-focus-play
supersedes: []
branch: fix/191-calibragem-mobile
constitution_version: 1.0.0
created_at: 2026-12-02
updated_at: 2026-12-02
---

# Corrigir a calibragem móvel e o alinhamento da câmera

A [issue #191](https://github.com/wezercarvalho/guess-my-move/issues/191) acompanha a padronização.

- **FR-001:** Na Bolita, pontos e vídeo ocupam a mesma área visível, inclusive em retrato e paisagem, com os pontos alinhados à imagem espelhada.
- **FR-002:** Na Teia Urbana, reconhecer as palmas libera a entrada por botão. Baixar as mãos após concluir não reinicia a calibragem. O jogo orienta o retorno das mãos ao quadro antes de interpretar gestos. Uma perda breve antes de concluir mantém a etapa.
- **FR-003:** Na Teia Urbana, a direção pedida aparece junto à prévia e ao centro da tela, com indicação visual e retorno da leitura. A ação de ativar a câmera fica visível na abertura em celular, também na Bolita.
- **FR-004:** Verificar geometria, etapas, interação e recuperação em navegador, documentando a diferença entre emulação e teste físico.

O auxílio sonoro será planejado posteriormente. Preservar privacidade, modelos, regras de tiro e a direção por rosto.
