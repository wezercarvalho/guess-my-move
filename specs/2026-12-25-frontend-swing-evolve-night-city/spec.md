---
id: 2026-12-25-frontend-swing-evolve-night-city
title: Aproximar o Detalhado da Teia Urbana da capa do jogo
slug: frontend-swing-evolve-night-city
strategy: sdd
domain: frontend
capability: swing
objective: evolve-night-city
summary: Refazer o visual Detalhado da Teia Urbana com fachadas, ruas, céu e teia próximos da capa, com guarda de desempenho no navegador.
status: implementing
owners:
    - wezercarvalho
reviewers: []
aliases:
    - Teia Urbana
    - Hora azul
    - Cidade à noite
    - Visual Detalhado
code_paths:
    - apps/web/src/swing/
    - apps/web/scripts/
related_specs:
    - 2026-12-04-frontend-swing-add-blue-hour-visual
    - 2026-12-03-frontend-bolita-realistic-theme
supersedes: []
branch: feat/swing-visual-night-city
constitution_version: 1.0.0
created_at: 2026-12-25
updated_at: 2026-12-26
---

# Aproximar o Detalhado da Teia Urbana da capa do jogo

## Resumo

Refazer a camada visual do **Detalhado** para que a cidade em jogo lembre a [capa da Teia Urbana](../../apps/web/src/home/art/swing.webp): céu azul profundo com nuvens e poente no fim da avenida, janelas com interior iluminado, terraços ocupados, avenida molhada com trânsito e árvores, horizonte distante e teia trançada e brilhante. O mapa, a física e as regras são os mesmos.

## Problema

O piloto da Hora azul trocou cores e texturas sobre a mesma cidade de blocos. O mantenedor avaliou que o resultado ainda não é adequado e pediu um modo mais compatível com a imagem da Teia Urbana, com o desempenho garantido, porque o jogo roda no navegador junto da detecção por câmera.

## Objetivos

- Aproximar a cena jogável da capa nos elementos que a definem: céu, fachadas, terraços, avenida, horizonte e teia.
- Dar vida à cidade com trânsito e nuvens em movimento, sem efeito no jogo.
- Proteger a fluidez em aparelhos mais fracos com uma redução automática de nitidez.
- Manter o Clássico igual e sem custo adicional.

## Fora de escopo

- Trocar o mapa de Midtown pela Avenida Paulista ou alterar limites, colisões, âncoras, física, gestos e contratos.
- Tornar o Detalhado o padrão.
- Carros, árvores ou terraços com colisão. Personagens e pedestres.
- Efeitos de tela cheia, como brilho por pós-processamento.

## Atores

- **Jogador:** balança pela cidade no Detalhado, sozinho ou em dupla.
- **Mantenedor:** compara a cena com a capa e aceita o resultado no merge.

## Histórias de usuário

### US-001 — Reconhecer a capa durante o jogo (P1)

Como jogador, quero ver em jogo a cidade que a capa promete para sentir que estou nela.

**Teste independente:** capturar os mesmos pontos de vista antes e depois e comparar com a capa.

**Critérios de aceitação:**

1. **Dado** o Detalhado na avenida, **quando** olhar para o fim dela, **então** aparecem céu azul com nuvens, faixa de poente, prédios distantes, pista molhada, faróis, lanternas, postes e árvores.
2. **Dada** uma fachada próxima, **quando** passar por ela, **então** as janelas acesas mostram um interior com profundidade e as apagadas refletem o céu.
3. **Dada** uma vista de cima, **quando** olhar os terraços, **então** há equipamentos, caixas d'água e antenas com luz vermelha dentro do contorno de cada prédio.
4. **Dada** uma teia lançada, **quando** ela prender, puxar e soltar, **então** cada estado é distinguível.

### US-002 — Jogar com fluidez (P1)

Como jogador, quero que o jogo continue responsivo mesmo num aparelho mais simples.

**Teste independente:** simular quadros lentos e observar a nitidez cair somente no Detalhado e voltar ao normal na troca.

**Critérios de aceitação:**

1. **Dado** o Detalhado com quadros longos seguidos, **quando** a lentidão persistir, **então** a resolução da cena diminui em etapas até um limite.
2. **Dada** uma redução que não melhora o tempo, **quando** isso for constatado, **então** a nitidez volta ao último nível que ajudou.
3. **Dada** a primeira ativação do Detalhado, **quando** os materiais ainda estão sendo preparados, **então** o jogo segue no visual atual, sem travar.

## Requisitos funcionais

- **FR-001:** O Detalhado DEVE apresentar céu azul profundo com nuvens, faixa de poente no eixo das avenidas e horizonte distante, com a cidade se dissolvendo na névoa sem emenda.
- **FR-002:** As fachadas DEVEM ter famílias distintas de vidro, escritórios, residências e concreto aparente, com colunas e vigas em relevo, janelas acesas que mostram interior e térreos comerciais, em todo o mapa. O relevo é decorativo e não altera a colisão.
- **FR-003:** Os terraços DEVEM receber equipamentos, caixas d'água, antenas e torres sem ultrapassar o contorno do prédio.
- **FR-004:** As ruas DEVEM ter calçada, faixas, travessias, faixa vermelha de ônibus, reflexos de pista molhada, postes, árvores e trânsito em movimento, posicionados a partir das vias do mapa.
- **FR-005:** A teia DEVE ser trançada e brilhante e distinguir ancoragem, balanço, puxão, soltura e âncora no céu.
- **FR-006:** Trânsito e nuvens DEVEM ser somente decorativos e ficar parados quando o sistema pedir movimento reduzido.
- **FR-007:** Mapa, física, câmera, mira, sala e sinalização DEVEM permanecer os mesmos. O Clássico continua o padrão e com a mesma aparência.
- **FR-008:** O jogo DEVE reduzir a resolução da cena em etapas quando os quadros do Detalhado ficarem longos, recuperá-la quando a folga voltar e restaurá-la ao trocar de visual.
- **FR-009:** A primeira ativação DEVE preparar os materiais em segundo plano e manter o visual atual até a cena estar pronta. Uma falha mantém o Clássico.

## Requisitos não funcionais

- **NFR-001:** Valem os limites comparativos já aprovados: p95 do Detalhado até o maior valor entre 20 ms e 1,25 × o p95 do Clássico, e quadros acima de 33,3 ms até 5 pontos percentuais acima do Clássico. A comprovação exige GPU física.
- **NFR-002:** O Detalhado DEVE transferir até 1 MiB exclusivo, num único módulo, e nenhum byte exclusivo no Clássico.
- **NFR-003:** O número de chamadas de desenho e de triângulos por quadro DEVE ser registrado nos mesmos pontos de vista das capturas.
- **NFR-004:** Todos os recursos DEVEM ser gerados pelo próprio app. A câmera segue local, e a atribuição do OpenStreetMap permanece visível.

## Edge cases

- Terraço estreito, côncavo ou baixo fica sem equipamento quando ele não cabe com folga.
- Trocar de visual durante a preparação descarta o pedido anterior.
- Quadros longos causados pela detecção por câmera não devem deixar a cena borrada sem ganho.
- Sair do jogo durante a preparação libera os recursos já criados.

## Hipóteses e dependências

- A capa mostra a Avenida Paulista, e o mapa é Midtown. A aproximação é de atmosfera, materiais e luz, sem reproduzir os prédios da capa.
- Esta entrega revê FR-005 e CQ-003 da [Hora azul](../2026-12-04-frontend-swing-add-blue-hour-visual/spec.md), que mantinham céu e carros parados no piloto. O motivo está na [clarificação](clarification.md).
- O ambiente de desenvolvimento não tem GPU física. A medição final segue na #221.

## Critérios mensuráveis de sucesso

- **SC-001:** Capturas dos mesmos pontos de vista, antes e depois, mostram os elementos de FR-001 a FR-005.
- **SC-002:** Testes comprovam a permanência do mapa e da câmera, a troca de visual, a preparação em segundo plano, a redução de nitidez e a liberação de recursos.
- **SC-003:** A validação registra chamadas de desenho, triângulos, tempo de criação e bytes transferidos, e declara o que falta comprovar em GPU física.
