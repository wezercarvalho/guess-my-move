---
id: 2026-12-04-frontend-swing-add-blue-hour-visual
title: Oferecer o visual Detalhado em Midtown Manhattan
slug: frontend-swing-add-blue-hour-visual
strategy: sdd
domain: frontend
capability: swing
objective: add-blue-hour-visual
summary: Oferecer Hora azul em toda a Midtown jogável com troca local entre Clássico e Detalhado.
status: implementing
owners:
    - wezercarvalho
reviewers: []
aliases:
    - Teia Urbana
    - Hora azul
    - Midtown Manhattan
    - Clássico e Detalhado
code_paths:
    - apps/web/src/swing/
related_specs:
    - 2026-10-28-game-arranha-teia-build-first-person-web-swing
    - 2026-10-30-game-arranha-teia-add-city-catalog
    - 2026-11-06-game-swing-add-cooperative-multiplayer
    - 2026-12-03-frontend-bolita-realistic-theme
supersedes: []
branch: codex/teia-urbana-hora-azul-spec
constitution_version: 1.0.0
created_at: 2026-12-04
updated_at: 2026-12-04
---

# Oferecer o visual Detalhado em Midtown Manhattan

## Resumo

Aplicar a direção visual **Hora azul** a toda a Midtown Manhattan jogável. A pessoa escolhe entre **Clássico** e **Detalhado** no mesmo mapa e compara as opções durante um percurso real de teia.

## Problema

A cidade jogável usa fachadas, luz e céu mais simples que os da capa da Teia Urbana. Um percurso curto e reproduzível permite comparar os visuais. Uma travessia longa verifica se a ambientação mantém continuidade em todo o mapa.

## Objetivos

- Cobrir o mapa jogável de Midtown com a Hora azul e demonstrar fachadas de perto e horizonte durante o balanço.
- Aproximar Midtown da referência em cor do céu, contraste entre janelas e fachadas, profundidade da avenida e visibilidade da teia.
- Permitir evoluir o Detalhado sem duplicar o mapa ou a simulação.

## Fora de escopo

- Expandir os limites da Midtown atual, adicionar mapas ou reconstruir individualmente todos os prédios.
- Adicionar pontos de interação, encontros públicos, entrada em outros jogos, Retrô ou novos modos. Tráfego em movimento, vento nas árvores e animação de céu também ficam para evoluções futuras.
- Alterar física, colisões, pontos de ancoragem, gestos, contratos cooperativos ou regras.
- Migrar para outra engine. A validação desta etapa cobre o navegador desktop.

## Atores

- **Jogador:** escolhe a aparência e percorre Midtown no Viajante ou no Cooperativo.
- **Mantenedor:** revisa a fidelidade em movimento e os resultados comparativos de desempenho.

## Histórias de usuário

### US-001 — Alternar o visual durante a partida (P1)

Como jogador, quero alternar entre Clássico e Detalhado para escolher a aparência sem interromper o balanço nem perder a sala.

**Teste independente:** alternar durante a preparação e após lançar a teia, com o progresso e a sessão visíveis.

1. **Dado** um navegador sem preferência salva, **quando** abrir Midtown, **então** o Clássico é exibido. A preparação e o campo oferecem as duas opções.
2. **Dado** um balanço em andamento, **quando** a troca for concluída, **então** a mesma sessão segue com a trajetória, a ancoragem e os controles em curso.
3. **Dada** uma sala com dois clientes, **quando** apenas um escolher Detalhado, **então** a escolha afeta somente esse cliente.

### US-002 — Reconhecer a Hora azul em movimento (P1)

Como jogador, quero atravessar Midtown com a atmosfera da capa e distinguir a teia, a mira e as superfícies durante o percurso.

**Teste independente:** percorrer uma rota curta no Detalhado, passando perto de uma fachada e olhando para o horizonte em balanço, e uma travessia longa que passa por setores distantes do mapa.

1. **Dado** o percurso de avaliação, **quando** rodar em Detalhado, **então** o céu azul de fim de tarde, as janelas quentes e pelo menos duas aparências de fachada são distinguíveis.
2. **Dado** um ponto de ancoragem disponível, **quando** a câmera passar por áreas claras e escuras, **então** a indicação de alvo e a teia continuam legíveis.
3. **Dada** uma teia ativa durante o balanço, **quando** o jogador fechar o punho para puxar, **então** o encurtamento e a aproximação da âncora ficam visíveis. Ao soltar, a teia deixa de aparecer e a trajetória segue pela física atual.
4. **Dada** uma fachada escalável, **quando** o jogador se agarrar e subir, **então** o contato e a subida são perceptíveis no enquadramento e nas referências da fachada.
5. **Dado** o Detalhado ativo, **quando** atravessar regiões distantes ou se aproximar dos limites do mapa, **então** a atmosfera, fachadas e janelas mantêm a direção Hora azul sem reaparecer o visual Clássico por setor.

## Requisitos funcionais

- **FR-001:** Oferecer Clássico como padrão e Detalhado como opção local. Restaurar a última escolha que carregou com sucesso, quando disponível.
- **FR-002:** Aplicar céu, atmosfera, fachadas e janelas em Hora azul a todo o mapa jogável atual de Midtown. Usar menor densidade visual à distância, preservando continuidade e silhueta. Preservar a leitura da mira, dos pontos de ancoragem e dos elementos cooperativos existentes.
- **FR-003:** Usar os mesmos dados de mapa, câmera, colisão, física e sessão nos dois visuais. Alterar o visual sem reiniciar a partida nem transmitir a preferência à outra pessoa.
- **FR-004:** Carregar os recursos exclusivos do Detalhado ao ativar ou restaurar a preferência. Se o carregamento falhar, seguir em Clássico na mesma sessão e oferecer nova tentativa.
- **FR-005:** Manter céu, árvores, iluminação das janelas e os poucos carros estacionados estáticos. Mostrar o deslocamento e a profundidade da cidade pela perspectiva durante o percurso. _Revisto em 2026-12-25: a [evolução da cidade noturna](../2026-12-25-frontend-swing-evolve-night-city/spec.md) põe trânsito e nuvens em movimento, sem colisão._
- **FR-006:** Tornar distinguíveis a ancoragem, o balanço com a teia presa, o puxão que encurta a teia, a soltura e o contato com a parede durante a escalada. O retorno visual deve acompanhar os estados existentes do jogo.

## Requisitos não funcionais

- **NFR-001:** Separar no código a definição do visual, os dados do mapa e a lógica da partida. A revisão deve demonstrar que ajustes em fachadas, luz e atmosfera ficam na camada de renderização e reutilizam o mapa e a simulação existentes.
- **NFR-002:** Comparar os dois visuais no mesmo percurso, aparelho, resolução e cenário de rastreamento ativo. Registrar configuração, bytes adicionais transferidos, tempo de quadro mediano e p95 e ocorrências acima de 33,3 ms. Usar 16,7 ms por quadro como referência de 60 Hz. Aprovar os limites comparativos no plano e medir o Clássico antes de implementar o Detalhado. Incluir a travessia longa na comparação.
- **NFR-003:** Preservar processamento local e transitório da câmera e a atribuição de OpenStreetMap. A medição não deve gravar frames nem enviar imagens.

## Casos de limite

- Sem preferência gravada ou armazenamento indisponível, o Clássico abre normalmente e a escolha funciona na sessão atual.
- Se a pessoa voltar ao Clássico durante o carregamento do Detalhado, a conclusão de um carregamento anterior não muda a escolha atual.
- Próximo aos limites da cidade ou ao alternar entre faixas de distância visual, as fachadas, o solo e as silhuetas permanecem coerentes com o tema escolhido.

## Hipóteses e dependências

- Usar o renderizador Three.js já integrado ao jogo. O protocolo de validação fixa o percurso curto e a travessia longa antes de comparar os visuais.
- O conceito define luz, materiais e contraste esperados. A comparação considera a vista real em movimento.
- A primeira comparação será em Chromium desktop. O planejamento deve indicar a máquina de referência, a GPU e os limites com o Clássico como linha de base.

## Critérios mensuráveis de sucesso

- **SC-001:** Um registro do mesmo percurso nos dois visuais, sem exibir a webcam, documenta as fachadas de perto, o horizonte, a mira, a ancoragem, o balanço, o puxão, a soltura e a escalada. Uma travessia com pontos no centro e perto dos limites comprova a cobertura integral.
- **SC-002:** Um teste local confirma troca de visual com teia ativa. Uma sessão com dois clientes confirma que a escolha é individual e ambos permanecem na sala.
- **SC-003:** O relatório de desempenho compara os dois visuais sob as mesmas condições, apresenta as métricas de NFR-002 e comprova que abrir o Clássico sem preferência não solicita recursos exclusivos do Detalhado.

## Referências visuais

- [Hora azul aprovada](references/hora-azul.webp), referência de cor, iluminação, profundidade das fachadas e leitura da teia.
- [Capa atual da Teia Urbana](../../apps/web/src/home/art/swing.webp).
- Quadros dos estudos de [balanço](references/balanco.webp) e [escalada](references/escalada.webp). Os quadros ilustram a leitura em primeira pessoa e são referências de pré-produção.
