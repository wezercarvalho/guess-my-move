# Clarificação — 2026-11-12-game-marbles-build-two-hand-shot

## Contexto

- **Spec:** `spec.md`
- **Status de entrada:** `specified`
- **Constituição:** `1.0.0`
- **Iniciada em:** `2026-11-12`

## Log de decisões

### CQ-001 — Como a mão esquerda define a força

- **Data:** `2026-11-12`
- **Impacto:** crítico
- **Pergunta:** a força vem da altura absoluta da mão no quadro, de um movimento de bombear ou da altura relativa ao ponto em que a mão apareceu?
- **Decisão:** altura absoluta no quadro: embaixo = 0%, em cima = 100%; mão parada mantém o valor.
- **Razão:** é direta, previsível e permite ajustar e segurar um valor antes de soltar.
- **Alternativas rejeitadas:** bombear (mais físico, menos preciso e esvazia sozinho); relativa ao início (depende de onde a mão entrou, menos previsível).
- **Seções atualizadas em `spec.md`:** US-001, FR-003, FR-004.

### CQ-002 — Como a mão direita define a direção

- **Data:** `2026-11-12`
- **Impacto:** crítico
- **Pergunta:** a direção vem do indicador apontando, da posição da mão mapeada no campo ou do ângulo do pulso?
- **Decisão:** sentido do dedo indicador (base → ponta), como apontar.
- **Razão:** funciona com a mão em qualquer lugar do quadro e não interfere na força.
- **Alternativas rejeitadas:** posição no campo (mistura alcance da mão com mira); ângulo do pulso (giro limitado e cansativo).
- **Seções atualizadas em `spec.md`:** US-002, FR-005, edge case do dedo apontando para a câmera.

### CQ-003 — Qual mão faz o joinha de soltar

- **Data:** `2026-11-12`
- **Impacto:** alto
- **Pergunta:** o joinha vale de qualquer mão, só da esquerda ou só da direita?
- **Decisão:** qualquer mão; força e direção ficam travadas no último quadro estável antes do gesto começar.
- **Razão:** fechar a mão para o joinha altera a altura e o indicador; travar antes do gesto evita estragar a mira.
- **Alternativas rejeitadas:** só a esquerda; só a direita (exigem lembrar qual mão e não resolvem a perturbação da mira).
- **Seções atualizadas em `spec.md`:** US-003, FR-007, FR-008, FR-009.

### CQ-004 — Substituir ou somar aos controles atuais

- **Data:** `2026-11-12`
- **Impacto:** crítico
- **Pergunta:** o controle de duas mãos entra como terceira opção, como novo padrão ou substitui pinça e estalo?
- **Decisão:** substitui tudo: pinça e estalo são removidos do jogo. **Revisada pela CQ-007.**
- **Razão:** decisão do maintainer por um único controle.
- **Alternativas rejeitadas:** terceira opção; novo padrão mantendo os antigos.
- **Seções atualizadas em `spec.md`:** Resumo, Objetivos, US-004, FR-011.

### CQ-005 — Como identificar a mão esquerda e a direita

- **Data:** `2026-11-12`
- **Impacto:** alto
- **Pergunta:** a mão é identificada pela lateralidade do MediaPipe ou pelo lado da tela em que aparece (como o Arranha-Teia)?
- **Decisão:** lateralidade nativa do MediaPipe, apresentada do ponto de vista do jogador.
- **Razão:** o pedido é habilitar as duas mãos nativamente no MediaPipe; a lateralidade continua correta com as mãos cruzadas.
- **Alternativas rejeitadas:** lado da tela (falha com mãos cruzadas ou ambas no mesmo lado).
- **Seções atualizadas em `spec.md`:** FR-001, FR-002, edge cases de mesma lateralidade e mãos cruzadas, Hipóteses.

### CQ-006 — Estalo: punho fechado seguido de joinha

- **Data:** `2026-11-12`
- **Impacto:** alto
- **Pergunta:** com o joinha simples e o estalo (punho → joinha) aceitos, o que distingue o estalo?
- **Decisão:** o estalo dispara no primeiro quadro do joinha, sem a confirmação de quadros do joinha simples, com força e direção travadas antes de o punho começar.
- **Razão:** dá um disparo mais imediato a quem faz o movimento completo; travar antes do punho evita que fechar a mão desvie a mira.
- **Alternativas rejeitadas:** bônus de força (muda o equilíbrio do tiro); só outro gatilho, idêntico ao joinha (o estalo não teria efeito).
- **Seções atualizadas em `spec.md`:** Resumo, US-003 (cenários 6 e 7), FR-014, FR-015, edge cases do estalo, SC-002.
- **Aprovação:** maintainer na sessão de 2026-11-12, dentro da autorização antecipada dos gates.

### CQ-007 — Manter a pinça e trocar só o estalo

- **Data:** `2026-12-08`
- **Impacto:** crítico
- **Pergunta:** ao levar o controle de duas mãos para a `main` atual, ele substitui pinça e estalo (CQ-004) ou só o estalo?
- **Decisão:** substitui só o estalo (alpha); a opção Duas mãos entra no seletor como estável e a pinça continua inalterada e como padrão.
- **Razão:** decisão do maintainer de não comprometer o que já está na `main`.
- **Alternativas rejeitadas:** remover a pinça (CQ-004 original).
- **Seções atualizadas em `spec.md`:** Resumo, Objetivos, US-004, FR-011, Hipóteses, SC-003.

### CQ-008 — Dicas vermelhas de posicionamento

- **Data:** `2026-12-08`
- **Impacto:** baixo
- **Pergunta:** o guia continua mostrando em vermelho as dicas de posicionamento ("Mostre as duas mãos para a câmera, na altura do peito, com boa luz." e, na pinça, "Palma para a câmera, na altura do peito, com boa luz.")?
- **Decisão:** não; as duas dicas saem. O status cinza acima do campo continua pedindo as mãos, e as dicas de correção do joinha (direção, força, mão fora da câmera) ficam.
- **Razão:** pedido do maintainer durante o teste local.
- **Alternativas rejeitadas:** manter a dica só em um dos controles.
- **Seções atualizadas em `spec.md`:** nenhuma (o aviso de mãos ausentes continua pelo status).

## Hipóteses remanescentes

- Lateralidade com imagem espelhada: o MediaPipe assume imagem espelhada ao rotular; o plano deve confirmar a convenção e o teste com câmera real (SC-001) a valida.
- Edge cases sem pergunta explícita (uma mão só, joinha mantido, dedo apontando para a câmera, mesma lateralidade nas duas mãos) foram definidos pelo agente com o comportamento mais conservador e foram aprovados no Gate 1.

## Gate 1 — Clarificação aprovada

- **Status:** aprovado
- **Aprovador:** Robson
- **Data:** `2026-11-12`
- **Artefatos aprovados:** `spec.md`, `clarification.md`
- **Referência:** aprovação explícita do maintainer na sessão de 2026-11-12 ("aprovado, pode seguir com o plano").
- **Observações:** os quatro comportamentos de edge case definidos pelo agente (uma mão só, joinha mantido, dedo apontando para a câmera, mesma lateralidade nas duas mãos) foram aprovados junto com a spec.
