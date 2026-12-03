---
id: 2026-12-03-frontend-bolita-realistic-theme
title: Oferecer o visual Detalhado no Bolita
slug: frontend-bolita-realistic-theme
strategy: sdd
domain: frontend
capability: bolita
objective: realistic-theme
summary: Adicionar o visual Luz dourada e quatro aparências locais para a bolita de tiro.
status: validated
owners:
    - wezercarvalho
reviewers: []
aliases:
    - Luz dourada
    - Realista
code_paths:
    - apps/web/src/marbles/
related_specs:
    - 2026-12-02-frontend-bolita-finish-screens
supersedes: []
branch: feat/bolita-luz-dourada
constitution_version: 1.0.0
created_at: 2026-12-03
updated_at: 2026-12-03
---

# Oferecer o visual Detalhado no Bolita

A [iniciativa #205](https://github.com/wezercarvalho/guess-my-move/issues/205) aproxima o campo da capa com o tema **Detalhado**, selecionável ao lado do visual Clássico.

## Requisitos

- **FR-001:** Abrir no Clássico em um navegador sem preferência. Permitir trocar de visual na preparação e no campo, preservando a partida e os controles.
- **FR-002:** Carregar a arte do Detalhado somente quando ele for selecionado ou restaurado. Preservar o último visual escolhido com sucesso. Se o Detalhado falhar, voltar ao Clássico na mesma partida.
- **FR-003:** Exibir a direção artística Luz dourada na vista superior fixa. Preservar a leitura das marcações, mira, mão e autoria da bolita de tiro.
- **FR-004:** No Detalhado, oferecer Comum, Leiteira, Olho de gato e Ferro para a própria bolita de tiro, com prévias na preparação e Comum como padrão. Preservar localmente a escolha. O raio visual segue o raio do corpo, e a escolha é cosmética no cliente.
- **FR-005:** Usar o mesmo estado para o campo Clássico e Detalhado, preservar caminhos local e online, regras, física, gestos e contratos de rede. Bolitão e Retrô são evoluções posteriores.
- **NFR-001:** Comparar Clássico e Detalhado com o rastreamento ativo, registrar carga adicional e distribuição dos tempos de quadro. Usar 60 FPS em tela de 60 Hz como referência de medição. O aceite desta etapa cobre Chromium desktop. A validação em aparelhos mobile físicos segue na [issue #217](https://github.com/wezercarvalho/guess-my-move/issues/217). Manter os recursos carregados uma vez por sessão e reutilizá-los em trocas.

## Referências aprovadas

- [Campo Luz dourada](references/luz-dourada.webp) e [capa](references/capa.webp).
- [Vidro comum](references/vidro-comum.webp), [leiteira](references/leiteira.webp), [olho de gato](references/olho-de-gato.webp) e [ferro](references/ferro.webp).
