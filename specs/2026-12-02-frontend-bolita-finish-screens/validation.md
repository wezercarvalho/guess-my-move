# Validação

## Estado

Implementação em revisão. O aceite visual no PR permanece com o mantenedor.

## Evidências

- FR-001 e FR-002. As regressões de montagem do campo antes do início e do botão de expansão falharam na base. O Chromium confirmou criação, entrada por código, prontidão, início e saída em 320, 390 e 1440 px.
- FR-003. No Chromium, o campo expandido manteve o mesmo canvas, os tiros restantes e o fluxo de quadros da câmera simulada. Foram conferidos o botão de retorno, Escape, o foco, a dica em retrato e a reorientação em paisagem.
- FR-004. As suítes do frontend conferem o resultado local, troca de modo e ações online. O navegador conferiu uma partida local até o resultado com gestos simulados, o retorno à partida e a confirmação e cancelamento de revanche com estados online simulados. Dois clientes reais do servidor local exercitaram pausa e reconexão em uma partida.
- FR-005. As capturas da revisão incluem desktop, celular, paisagem no campo expandido e trechos numerados nas telas com rolagem.

## Gate 3 — Convergência validada

- **Veredito:** pendente de aceite do mantenedor.
