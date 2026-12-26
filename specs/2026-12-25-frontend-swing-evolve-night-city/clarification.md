# Clarificação — Aproximar o Detalhado da Teia Urbana da capa do jogo

## Contexto

- **Spec:** [spec.md](spec.md)
- **Status de entrada:** `specified`
- **Constituição:** `1.0.0`
- **Iniciada em:** `2026-12-25`

## Log de decisões

### CQ-001 — Referência visual

- **Data:** `2026-12-25`
- **Impacto:** crítico
- **Pergunta:** o que falta ao Detalhado da Teia Urbana?
- **Decisão:** o mantenedor enviou a capa do jogo e pediu para "evoluir para um modo mais compatível com a imagem do teia urbana".
- **Razão:** a Bolita já recebeu evoluções detalhistas, e a Teia Urbana "ainda não está adequada".
- **Alternativas rejeitadas:** ajustar apenas cores e texturas do piloto.
- **Seções atualizadas em `spec.md`:** objetivos, FR-001 a FR-005 e SC-001.

### CQ-002 — Desempenho

- **Data:** `2026-12-25`
- **Impacto:** crítico
- **Pergunta:** quanto o visual pode custar?
- **Decisão:** o mantenedor pediu para "garantir a performance, já que roda no navegador". Os limites aprovados na Hora azul continuam valendo, com redução automática de nitidez como proteção.
- **Razão:** a cena divide o aparelho com a detecção de mãos e rosto.
- **Alternativas rejeitadas:** pós-processamento de brilho e sombras em tempo real, pelo custo por quadro.
- **Seções atualizadas em `spec.md`:** US-002, FR-008, FR-009 e NFR-001 a NFR-003.

### CQ-003 — Trânsito e nuvens em movimento

- **Data:** `2026-12-25`
- **Impacto:** médio
- **Pergunta:** a cidade continua parada, como no piloto?
- **Decisão:** trânsito e nuvens passam a se mover, sem colisão. Esta é uma interpretação de quem implementou, a partir do pedido de aproximar o jogo da capa, e não uma fala do mantenedor. O aceite fica para o merge.
- **Razão:** os faróis e lanternas ao longo da avenida são um dos elementos mais fortes da capa. O movimento é calculado na placa de vídeo.
- **Alternativas rejeitadas:** manter tudo parado, porque a avenida parece uma maquete durante o balanço.
- **Seções atualizadas em `spec.md`:** FR-004, FR-006 e hipóteses.

### CQ-004 — Mapa e jogabilidade

- **Data:** `2026-12-25`
- **Impacto:** alto
- **Pergunta:** a aproximação exige mudar o mapa ou a jogabilidade?
- **Decisão:** não. O mapa continua sendo Midtown, conforme a decisão anterior do mantenedor na #219. O pedido abriu espaço para ajustar a jogabilidade se fosse necessário, e nenhum ajuste foi necessário.
- **Razão:** a leitura de âncoras, mira e fachadas foi preservada com a geometria existente.
- **Alternativas rejeitadas:** novo mapa da Avenida Paulista nesta entrega.
- **Seções atualizadas em `spec.md`:** fora de escopo e FR-007.

### CQ-005 — Visual padrão

- **Data:** `2026-12-25`
- **Impacto:** médio
- **Pergunta:** o Detalhado passa a ser o padrão?
- **Decisão:** não. O Clássico continua o padrão até a medição em GPU física.
- **Razão:** o orçamento de quadros ainda não foi comprovado fora da emulação por software.
- **Alternativas rejeitadas:** trocar o padrão sem medição.
- **Seções atualizadas em `spec.md`:** FR-007 e fora de escopo.

## Hipóteses remanescentes

- O custo em GPU física é desconhecido. A medição da #221 confirma ou aponta o que reduzir.

## Gate 1 — Clarificação aprovada

- **Status:** aprovado
- **Aprovador:** mantenedor, @wezercarvalho
- **Data:** `2026-12-25`
- **Artefatos aprovados:** a direção descrita em `spec.md` e `clarification.md`
- **Referência:** autorização na sessão de desenvolvimento, com a capa anexada: "Pode realizar a evolução visual."
- **Observações:** a autorização veio antes da redação destes documentos. O texto deles e a CQ-003 são submetidos ao mantenedor na PR.
