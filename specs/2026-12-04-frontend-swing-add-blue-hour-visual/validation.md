# Validação do visual Hora azul em Midtown

## Estado

- **Spec:** [Hora azul em Midtown](spec.md)
- **Status:** coleta de evidências
- **Constituição:** 1.0.0
- **Executor/revisor:** Codex
- **Data:** `2026-12-04`

## Linha de base

A medição preliminar do [Clássico em WebGL por software](evidence/baseline-software.json) usou a revisão pública de Midtown anterior à mudança do renderizador. Ambiente Chromium 159.0.8154.6, 1280 × 800, SwiftShader, detectores de mãos e rosto no CPU e câmera sintética ativa. A amostra registra somente métricas, configuração e posições de câmera reproduzíveis. O percurso foi afinado após essa coleta para apontar a câmera para o miolo construído também nas aproximações aos limites.

A execução completa do orçamento de quadros na GPU de referência permanece pendente. Esta máquina não disponibiliza GPU física ao navegador. O protocolo completo está no [plano](plan.md#protocolo-de-avaliação), e `yarn workspace @guess-my-move/web benchmark:swing-visual` executa os dois percursos. A opção `--software --quick` identifica uma coleta preliminar.

## Evidência funcional revisada

- Os 27 testes direcionados no workspace web passaram. Exercitam seleção e persistência, falha e nova tentativa, descarte de seleção assíncrona obsoleta, recursos reutilizados, sinal de puxão e atribuição de fachadas em toda a geometria de Midtown.
- O build web produz um único módulo JS exclusivo para preparar os materiais e detalhes procedurais. Os recursos visuais são gerados localmente. A evidência de rede no navegador é feita pelo smoke de preparação.

## Gate 3

- **Veredito:** pendente de convergência
- **Limitações abertas:** tempo de quadro com GPU e câmera físicas não medido nesta máquina. Capturas da cena e verificação no piloto serão anexadas após a integração.
