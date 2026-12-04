# Validação do visual Hora azul em Midtown

## Estado

- **Spec:** [Hora azul em Midtown](spec.md)
- **Status:** coleta de evidências
- **Constituição:** 1.0.0
- **Executor/revisor:** Codex
- **Data:** `2026-12-04`

## Linha de base

A medição preliminar do [Clássico em WebGL por software](evidence/baseline-software.json) usou a revisão pública de Midtown anterior à mudança do renderizador. Ambiente Chromium 159.0.8154.6, 1280 × 800, SwiftShader, detectores de mãos e rosto no CPU e câmera sintética ativa. A amostra registra somente métricas, configuração e posições de câmera reproduzíveis. O percurso foi afinado após essa coleta para apontar a câmera para o miolo construído também nas aproximações aos limites.

A execução completa do orçamento de quadros na GPU de referência permanece pendente. Esta máquina não disponibiliza GPU física ao navegador. O protocolo completo está no [plano](plan.md#protocolo-de-avaliação), e `yarn workspace @guess-my-move/web benchmark:swing-visual` executa os dois percursos. A opção `--software --quick` identifica uma coleta preliminar. Em um desktop com GPU e webcam, usar `--camera-real` sem essas duas opções para executar o protocolo com uma câmera física.

## Comparação preliminar com o renderizador final

[Execução pareada](evidence/comparison-software.json) em Chromium 159, SwiftShader e 1280 × 800, com os dois detectores em CPU e câmera sintética de 640 × 480. Três repetições, um segundo de aquecimento e janelas de coleta de três e quatro segundos.

| Percurso  | Mediana dos p95 do Clássico | Mediana dos p95 do Detalhado |
| --------- | --------------------------: | ---------------------------: |
| Curto     |                    1.267 ms |                     1.583 ms |
| Travessia |                    1.233 ms |                     1.800 ms |

Todas as amostras passaram de 33,3 ms, com apenas duas a cinco amostras por execução. O custo da emulação saturou a medição. Esses dados exercitam o protocolo e servem de diagnóstico local. A medição em GPU física e o aceite do orçamento de quadros continuam pendentes.

## Evidência funcional revisada

- Os 27 testes direcionados no workspace web passaram. Exercitam seleção e persistência, falha e nova tentativa, descarte de seleção assíncrona obsoleta, recursos reutilizados, sinal de puxão e atribuição de fachadas em toda a geometria de Midtown.
- O build web produz um único módulo JS exclusivo para preparar os materiais e detalhes procedurais. Os recursos visuais são gerados localmente. O módulo exclusivo ficou abaixo de 7 KB no build local, aproximadamente 3 KB em gzip. Em Chromium com o build e servidor locais, abrir o Clássico fez zero solicitações a esse módulo. A primeira seleção solicitou o módulo uma vez.

### Sessão e continuidade

- Viajante em Chromium, com teclado. A troca para Detalhado manteve a teia do centro ativa e o mesmo canvas. Reabrir a página restaurou a escolha anterior.
- Cooperativo em Chromium com dois clientes e servidor NestJS local. Uma pessoa terminou em Detalhado e a outra em Clássico, na mesma sala em andamento.
- Capturas feitas no renderizador do jogo, a partir dos estados da travessia, confirmam a camada de Hora azul em diferentes áreas. [Clássico na mesma posição](evidence/classic-long-5.webp), [Detalhado no centro](evidence/detailed-long-5.webp), [Detalhado perto do extremo norte](evidence/detailed-long-1.webp) e [Detalhado no oeste](evidence/detailed-long-4.webp).
- A calibração com câmera sintética foi exercitada separadamente. Os testes da física do Swing cobrem o gesto de escalada e o ciclo da teia. O roteiro em GPU e câmera físicas completa a evidência de percepção e desempenho.

## Gate 3

- **Veredito:** pendente de convergência
- **Limitações abertas:** tempo de quadro com GPU e câmera físicas não medido nesta máquina. A publicação e sua verificação pública serão registradas após integração.
