# Clarificação — Automatizar o deploy na VPS com blue-green e drenagem de salas

## Contexto

- **Spec:** [spec.md](spec.md)
- **Status de entrada:** `specified`
- **Constituição:** 1.0.0
- **Iniciada em:** `2026-11-28`

## Log de decisões

### CQ-001 — Continuidade e estratégia de publicação

- **Data:** `2026-11-28`
- **Impacto:** crítico
- **Pergunta:** Como a atualização encaminha tráfego enquanto há partidas?
- **Decisão:** A [issue do piloto](https://github.com/wezercarvalho/guess-my-move/issues/181) e o encaminhamento do mantenedor determinam blue-green, candidata privada e drenagem por sala. O convite e a reconexão são encaminhados pelo código da sala original. A recarga é aplicada na volta ao lobby.
- **Razão:** Os jogos retêm salas na memória e a página pode depender de arquivos da revisão anterior.
- **Alternativas rejeitadas:** Recriar o único processo encerra as partidas. Canary divide tráfego fora da fronteira de salas escolhida para o piloto.
- **Seções atualizadas em `spec.md`:** FR-003 a FR-006, US-002 e US-003.

### CQ-002 — Reversão e distribuição

- **Data:** `2026-11-28`
- **Impacto:** alto
- **Pergunta:** Qual recuperação o mantenedor pode esperar e o que o piloto pode publicar?
- **Decisão registrada:** Reverter novas salas sem recriação enquanto o slot anterior estiver disponível. Queda do processo pode perder as salas que ele mantém. Retenção das imagens permite recuperar uma versão após drenar. Preservar HTTPS, avisos e a política atual do piloto.
- **Razão:** A reversão de rota não recria estado de memória. A revisão de licenças segue na [issue #179](https://github.com/wezercarvalho/guess-my-move/issues/179).
- **Seções atualizadas em `spec.md`:** FR-007, FR-008, NFR-001, NFR-003, US-004.

### CQ-003 — Primeira instalação

- **Data:** `2026-11-29`
- **Impacto:** alto
- **Pergunta:** A primeira instalação pode substituir a versão anterior do piloto?
- **Decisão:** Sim. O mantenedor confirmou neste chat que o piloto ainda não tem jogadores e autorizou a atualização integral inicial. A operação deve conferir que o piloto segue sem salas. A drenagem é requisito das trocas seguintes.
- **Razão:** A versão anterior abre o socket antes de escolher a sala e não possui os mecanismos de transição.
- **Seções atualizadas em `spec.md`:** hipóteses e dependências.

### CQ-004 — Rodadas HTTP durante trocas gerenciadas

- **Decisão:** o mantenedor reafirmou que o piloto vazio pode receber a instalação inicial, com o legado preservado. Dentro do acordo de continuidade blue-green, autorizou manter cada rodada de Cartas no processo de origem durante troca e reversão e incluir as rodadas recuperáveis na drenagem.
- **Limites:** coexistência de protocolos legados para migração de sessões ativas permanece fora desta entrega. A confirmação do piloto vazio não equivale a uma barreira contra novas admissões depois de uma leitura. Uso de câmera, margem e receptor seguem em validação pelo operador.

## Hipóteses remanescentes

- Validar a revisão efetiva da VPS, o acesso à receita histórica, a ausência de salas na primeira instalação e a capacidade de rodar dois slots. São insumos para o desenho e para a decisão de habilitar, registrados na spec.

## Gate 1 — Clarificação aprovada

- **Status:** aprovado
- **Aprovador:** mantenedor, Wezer Carvalho.
- **Data:** `2026-11-28`
- **Artefatos aprovados:** intenção da issue e decisões de voz, transcritas em [spec.md](spec.md) e em `clarification.md`.
- **Referência:** [Registro na issue #181](https://github.com/wezercarvalho/guess-my-move/issues/181#issuecomment-7236354390), que identifica a autorização prévia comunicada no repasse da sessão de voz de 2026-11-28.
- **Observações:** A aprovação antecipada cobre as decisões já discutidas. O mantenedor reservou o teste de ponta a ponta e o aceite final para uma sessão conjunta. O registro não atribui ao mantenedor revisão posterior dos arquivos.
