---
id: 2026-12-01-frontend-design-system-align-game-screens
title: Padronizar as telas dos jogos com o design system
slug: frontend-design-system-align-game-screens
strategy: sdd
domain: frontend
capability: design-system
objective: align-game-screens
summary: Aplicar a identidade visual e os padrões de interação existentes aos quatro jogos e documentar o resultado por entrada e estado.
status: specified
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

# Padronizar as telas dos jogos com o design system

## Resumo

Aplicar às telas dos jogos a identidade e os padrões de interação compartilhados do Guess My Move. Acompanhar a entrega pela [issue #191](https://github.com/wezercarvalho/guess-my-move/issues/191).

## Problema

A inicial e a página de licenças já usam a identidade visual atual. Os jogos combinam o design system com estilos locais e tratamentos diferentes para elementos equivalentes. Isso afeta a consistência dos cabeçalhos, das ações e do feedback quando a pessoa muda de jogo.

## Objetivos

- Tornar reconhecíveis a navegação, a hierarquia visual e os controles equivalentes nas quatro entradas de jogo.
- Preservar os fluxos existentes e documentar o resultado visual em celular e desktop.

## Fora de escopo

- Redesenho da inicial ou de Licenças e atribuições. Ambas entram na validação de regressão quando compartilharem um componente alterado.
- Reintrodução de Cartas ou Violão no Ar no menu inicial e mudanças de nomes ou rotas.
- Mudanças nas regras e resultados dos jogos, no comportamento das câmeras ou nos contratos online.
- Migração da governança do repositório para a revisão mais recente do Engineering Playbook.

## Atores

- **Jogador:** navega entre as entradas e reconhece as ações, o estado atual e as condições para jogar.
- **Mantenedor:** verifica a consistência visual e aprova os resultados com evidência por entrada.

## Histórias de usuário

### US-001 — Reconhecer a interface de cada jogo (P1)

Como jogador, quero encontrar padrões familiares em cada jogo para compreender a hierarquia e identificar a próxima ação.

**Teste independente:** abra cada entrada, percorra os estados da matriz e compare seus controles, navegação e feedback ao design system.

**Critérios de aceitação:**

1. **Dado** um estado coberto pela matriz, **quando** a interface aparece, **então** títulos, ações, controles e avisos equivalentes seguem a hierarquia, os tokens e os padrões do design system.
2. **Dado** um viewport de celular ou desktop, **quando** o jogador usa a interface, **então** as ações essenciais ficam acessíveis e a página permite foco visível nos controles operáveis por teclado.

### US-002 — Completar os fluxos conhecidos (P1)

Como jogador, quero continuar acessando os modos, as instruções e as partidas existentes após a mudança visual.

**Teste independente:** percorra as entradas com dados de teste e verifique a navegação, as preferências, os estados online e as transições da câmera aplicáveis.

**Critério de aceitação:** **Dado** um modo existente, **quando** o jogador entra, prossegue ou encontra um erro, **então** as ações, os avisos necessários e os resultados observáveis continuam disponíveis.

## Matriz de telas e estados

| Entrada      | Estados a conferir                                                                           |
| ------------ | -------------------------------------------------------------------------------------------- |
| Bolita       | Preparação e opções, lobby online, partida e resultado.                                      |
| Teia Urbana  | Seleção de cidade, preparação e calibração, lobby cooperativo, jogo e feedback.              |
| Cartas       | Seleção, treino e resultado, competitivo experimental e avisos aplicáveis, em pt-BR e en-US. |
| Violão no Ar | Preparação, execução, controles e erro de câmera aplicável.                                  |

## Requisitos funcionais

- **FR-001:** Aplicar os padrões do design system a navegação, títulos, botões, formulários, painéis, estados de foco e feedback equivalentes nas entradas da matriz. As áreas de jogo preservam a legibilidade e a posição dos elementos exigidos pela dinâmica de cada jogo.
- **FR-002:** Preservar as rotas diretas, as ações, os modos, os idiomas disponíveis, os estados de câmera e os avisos de privacidade e consentimento aplicáveis a cada fluxo.
- **FR-003:** Preservar o retorno à página inicial e a disponibilidade atual de cada entrada nos menus.

## Requisitos não funcionais

- **NFR-001:** Verificar a interface nos viewports de referência de 390 × 844 e 1440 × 900 CSS px, com foco visível e sem rolagem horizontal da página causada pelos controles ou pelo texto.
- **NFR-002:** Manter o contraste mínimo de 4,5:1 para texto comum e 3:1 para texto grande, componentes de interface e indicadores visuais de foco que precisem de contraste, conforme sua aplicação.
- **NFR-003:** Preservar o processamento local da câmera e a fronteira de dados vigente dos jogos, inclusive os avisos antes de transmissões escalares no modo competitivo de Cartas.

## Edge cases

- Câmera negada, desligada ou indisponível. Preservar a mensagem e a ação de recuperação que o fluxo já oferece.
- Entradas diretas em Cartas e Violão no Ar mesmo quando ausentes do menu.
- Textos em en-US, nomes longos, painéis expandidos e feedback dinâmico em larguras estreitas.
- Lobbies em espera ou reconexão. Preservar os controles e a indicação do estado da sessão.

## Hipóteses e dependências

- A inicial e Licenças e atribuições servem de referência em conjunto com a [spec original do design system](../2026-10-28-frontend-design-system-adopt-dark-gold/spec.md).
- A revisão visual pode usar estados reproduzíveis de teste. Limitações de navegação, sensores e dispositivos devem constar nas evidências.
- A validação do comportamento da câmera preserva o fluxo existente. A entrega visual não exige alterar permissões, retenção ou conteúdo de rede.

## Critérios mensuráveis de sucesso

- **SC-001:** Registrar pelo menos um comparativo antes/depois por entrada em cada viewport de referência, com uma matriz indicando os demais estados conferidos e limitações observadas.
- **SC-002:** Demonstrar navegação e ações representativas das quatro entradas, incluindo foco por teclado, sessão online, permissão de câmera e conteúdo localizado nos pontos aplicáveis.
- **SC-003:** Executar com sucesso os testes dos fluxos afetados e o gate de código aplicável à revisão entregue.
