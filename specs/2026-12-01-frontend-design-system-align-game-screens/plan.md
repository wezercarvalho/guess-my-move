# Plano

## Constitution Check — pré-design

- PASS. O escopo atua na apresentação da preparação. As regras, os dados da câmera e os contratos online ficam sob as interfaces atuais.

## Abordagem

- Trabalhar a partir de `MarblesScreen.tsx` e `marbles.css`, mantendo `useMarblesGame`, o lobby, o painel de câmera e o campo de jogo como entradas vigentes.
- Usar o padrão de seleção única do design system. Os itens terão nome, descrição, miniatura estática local e um marcador além da cor. Manter nome visível, grupo com legenda, ordem natural de foco e suporte por teclado. Consolidar metadados visuais por ID de modo para evitar listas paralelas de estado.
- Montar a preparação como uma seção distinta do campo ativo. Reusar os controles da Bolita para tipo de partida, adversário, dificuldade e gesto. O resumo lê os valores vigentes do jogo. A expansão de opções é local à interface.
- Manter as transições existentes para iniciar, trocar de modo e acessar o lobby. Revisar entradas diretas e voltar ao início. Alterações compartilhadas, caso necessárias, exigem comparação da inicial e de Licenças e atribuições.
- Entrega em PR próprio para a preparação. Se surgir regressão contra o piloto, o rollback é reverter o PR e verificar preparação, lobby e câmera na revisão restaurada.

## Evidências e sequência

| Requisito         | Tarefa | Evidência planejada                                                                                                                                    |
| ----------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-001            | T001   | Testes de seleção, foco e rótulos e capturas dos três modos nos viewports de referência.                                                               |
| FR-002            | T002   | Testes de meta e bot, opções recolhidas, resumo atualizado e início local.                                                                             |
| FR-003            | T003   | Testes do lobby, retorno e câmera. Conferir convidado por código e criação de sala com fixtures.                                                       |
| NFR-001 e NFR-002 | T004   | Comparativos antes/depois e conferência no Chromium em 320, 390 e 1440 px. Conferir foco, contraste, toque e ausência de rede externa para miniaturas. |

Para cada comportamento alterado, primeiro demonstrar a falha do teste e depois aplicar a menor mudança que o faça passar. As capturas demonstram layout, sem substituir o teste de interação. Executar `yarn check:all`, `yarn test:coverage`, `yarn test:sdd` e `yarn sdd:check` na revisão final.

## Constitution Check — pós-design

- PASS. A apresentação reutiliza o estado do jogo. A verificação de câmera, regras e contratos cobre a fronteira afetada.
- PASS. A implementação depende do Gate 2 e o aceite depende de evidência na PR.
