# Clarificação do visual Detalhado em Midtown

A [spec](spec.md) registra o comportamento vigente para revisão. Documento iniciado em `2026-12-04` sob a constituição SDD 1.0.0.

## Decisões do mantenedor

- **CQ-001 — Direção visual.** O mantenedor aprovou a proposta Hora azul apresentada como opção 1. A referência preservada orienta FR-002 e SC-001.
- **CQ-002 — Alcance.** O mantenedor pediu foco na primeira etapa e arquitetura que possa escalar. A entrega cobre toda a área jogável do mapa atual de Midtown. O quarteirão virou um percurso de referência para teste. Novos mapas, expansões de paisagem, interações e encontros entre jogos ficaram para evoluções futuras. Decisão refletida nos objetivos, no fora de escopo e em NFR-001.

- **CQ-003 — Ambientação do piloto.** O mantenedor concordou com a primeira versão estática para carros estacionados, árvores, céu e luz das janelas. A perspectiva em movimento e o retorno da teia e da escalada têm prioridade. Decisão refletida em FR-005 e FR-006. _Revista pela CQ-003 da [evolução da cidade noturna](../2026-12-25-frontend-swing-evolve-night-city/clarification.md), que põe trânsito e nuvens em movimento._
- **CQ-004 — Balançar e puxar.** Balançar é a trajetória com a teia presa. Fechar o punho aciona o puxão existente, que encurta a teia e aproxima o jogador da âncora. A leitura distinta de ambos e da soltura fica em US-002 e SC-001.

- **CQ-005 — Cobertura e nível de detalhe.** O mantenedor aprovou aplicar a Hora azul a toda a Midtown existente, com materiais e janelas reutilizados, maior riqueza perto do jogador e uma versão mais simples à distância. O aceite combina um percurso curto comparável com uma travessia longa de continuidade. Decisão refletida em FR-002, NFR-002 e SC-001.

## Condições para o plano

- Manter a nomenclatura Clássico e Detalhado da Bolita, a troca na preparação e durante o jogo e a preferência local em ambos os modos. O visual pode ser escolhido individualmente no Cooperativo.
- Concentrar o aceite em Chromium desktop e usar o mesmo percurso com câmera ativa para estabelecer a linha de base e a faixa de aceitação. A fixação do percurso e a configuração da medição seguem o protocolo do plano.

## Gate 1

- **Status:** aprovado
- **Aprovador:** mantenedor, @wezercarvalho
- **Data:** `2026-12-04`
- **Artefatos aprovados:** `spec.md` e `clarification.md`, reconciliados para cobrir todo o mapa jogável
- **Referência:** aceite explícito nesta conversa em resposta à proposta de cobertura integral, com percurso fixo e travessia longa, seguido do pedido de ajuste e preparação para implementação.
- **Observações:** aprovação da intenção revista. As escolhas técnicas, os limites de desempenho e a implementação seguem o Gate 2.
