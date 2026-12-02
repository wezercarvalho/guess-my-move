---
id: 2026-12-01-frontend-design-system-align-game-screens
title: Padronizar a preparação da Bolita com o design system
slug: frontend-design-system-align-game-screens
strategy: sdd
domain: frontend
capability: design-system
objective: align-game-screens
summary: Aplicar a opção B à preparação da Bolita, com os modos ilustrados e ações de partida local e online.
status: implementing
owners:
    - wezercarvalho
reviewers: []
aliases:
    - consistência visual dos jogos
    - padronização de telas
    - design system dos jogos
code_paths:
    - apps/web/
related_specs:
    - 2026-10-28-frontend-design-system-adopt-dark-gold
supersedes: []
branch: feat/191-padronizar-telas
constitution_version: 1.0.0
created_at: 2026-12-01
updated_at: 2026-12-01
---

# Padronizar a preparação da Bolita com o design system

## Resumo

A primeira entrega da [issue #191](https://github.com/wezercarvalho/guess-my-move/issues/191) aplica à preparação da Bolita a opção B aprovada pelo mantenedor. Bete, Triângulo e Cova aparecem com uma miniatura do campo e uma frase sobre o objetivo.

## Problema

Os três nomes de modo aparecem no mesmo conjunto de seletores que as demais opções. Quem está conhecendo a Bolita precisa descobrir a diferença entre os modos antes de iniciar a partida.

## Escopo

- Em desktop, mostrar as três miniaturas lado a lado. Em celular, apresentá-las em uma lista com a miniatura ao lado do nome e da descrição.
- Na mesma tela, oferecer Local ou Online, opções pertinentes e uma ação principal. As descrições são Bete «Acerte a bolinha-alvo», Triângulo «Tire as bolinhas do círculo» e Cova «Complete as três covas».
- Em Local, mostrar escolha de adversário. Exibir a dificuldade para Contra o bot e as opções de tiro com o valor atual visível. Resumir a configuração junto de Começar partida.
- Em Online, dar acesso ao lobby e aos fluxos vigentes de criar ou entrar com código. Preservar as escolhas ao voltar quando o fluxo atual já as mantém.

## Fora de escopo

- A aparência do lobby, da partida e do resultado entra em entregas posteriores da #191, assim como as outras entradas de jogo.
- Alterações nas regras, na câmera, nos contratos online, na disponibilidade das entradas ou na política de permissões.

## Histórias

### US-001 — Escolher sabendo o que muda

Como jogador, quero comparar os três modos pela aparência e pelo objetivo para conseguir escolher na primeira visita.

### US-002 — Iniciar com as opções certas

Como jogador, quero configurar a partida com os controles relevantes para iniciar localmente ou seguir para o lobby.

## Requisitos funcionais

- **FR-001:** Apresentar Bete, Triângulo e Cova com miniatura, objetivo, estado selecionado perceptível além da cor e operação por teclado.
- **FR-002:** Exibir opções locais pertinentes, valores atuais dos controles recolhidos e o resumo da partida junto da ação principal.
- **FR-003:** Preservar a rota `marbles.html`, o retorno à inicial e as transições existentes de partida, lobby e câmera.

## Requisitos não funcionais

- **NFR-001:** Sem rolagem horizontal em 320 px e 390 × 844. Registrar evidência em 390 × 844 e 1440 × 900, com foco visível e alvos de toque de 44 px para os controles novos.
- **NFR-002:** Preservar legibilidade, tokens visuais e fronteira de privacidade vigente. Os campos ilustrados ficam no app e dispensam chamadas externas.

## Critérios de sucesso

- **SC-001:** Comparativos antes/depois da preparação local e da entrada online nos dois viewports de referência.
- **SC-002:** Testes demonstram seleção, opções condicionais, início de partida, transição ao lobby e fluxo de câmera preservado.
- **SC-003:** Gates oficiais de código e SDD aprovados.
