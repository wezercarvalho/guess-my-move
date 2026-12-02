---
id: 2026-12-01-frontend-bolita-refine-preparation
title: Refinar a preparação da Bolita e padronizar conexões das páginas
slug: frontend-bolita-refine-preparation
strategy: sdd
domain: frontend
capability: bolita
objective: refine-preparation
summary: Simplificar a ajuda e a câmera da Bolita e centralizar a política de conexões das páginas do jogo.
status: validating
owners:
    - wezercarvalho
reviewers: []
aliases:
    - preparação da Bolita
    - CSP comum do Guess My Move
code_paths:
    - apps/web/
    - deploy/nginx.conf
related_specs:
    - 2026-12-01-frontend-design-system-align-game-screens
supersedes: []
branch: feat/191-refinar-preparacao
constitution_version: 1.0.0
created_at: 2026-12-01
updated_at: 2026-12-02
---

# Refinar a preparação da Bolita e padronizar conexões das páginas

A primeira revisão da opção B mostrou um resumo de rodada duplicado, seleção de gesto pouco explicativa, depuração antes do guia e espaço reservado para a câmera ainda desligada. A proteção de conexões externas também precisava de um padrão comum.

## Histórias

- **US-001:** Como jogador, quero entender a opção de tiro e encontrar o guia antes das ferramentas de depuração.
- **US-002:** Como jogador, quero entender o uso da câmera junto ao controle que a ativa e ter espaço para a prévia quando a câmera estiver ativa.
- **US-003:** Como mantenedor, quero uma regra comum de privacidade para as páginas atuais e futuras do mesmo frontend.

## Requisitos

- **FR-001:** A preparação mostra o resumo junto à ação principal. O painel de rodada aparece quando há partida ou sala e os alertas de câmera e detector continuam disponíveis.
- **FR-002:** Na preparação, as opções de tiro mostram nome, descrição e seleção. O guia precede a depuração, que permanece acessível como ação de menor destaque.
- **FR-003:** O aviso de privacidade fica junto do controle da câmera. A prévia visível acompanha a câmera ativa e não reserva espaço quando inativa.
- **FR-004:** As páginas HTML do Guess My Move recebem uma política HTTP de conexões na própria origem. O mesmo limite vale em desenvolvimento e preview. A câmera, os modelos locais, as APIs e o Socket.IO continuam operando.
- **FR-005:** O padrão de revisão visual registra desktop e celular, as variantes pertinentes e os trechos sucessivos quando houver rolagem.

- **FR-006:** Na preparação online, a área acima de Modo oferece apelido e entrada por código. Entrar usa a configuração da sala existente. Quem cria escolhe o modo e usa Criar sala na mesma posição de Começar partida no fluxo local.
- **FR-007:** O navegador lembra o apelido conforme a pessoa digita e remove o valor salvo quando o campo é apagado. O apelido só é enviado ao criar ou entrar em uma sala, sujeito à validação já existente.

## Limites e aceite

Preservar regras, protocolos, controle de câmera das outras telas e o comportamento de uma sala já criada. A revisão demonstra o fluxo local e o online no navegador e confere o cabeçalho nas entradas diretas e com prefixo da revisão. O onboarding aprofundado fica para uma próxima entrega.
