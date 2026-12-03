# Validação

## Evidências da candidata

- **FR-001 e FR-002.** Chromium em 1440 × 900 e 390 × 844 confirmou o Clássico inicial sem requisições dos cinco arquivos de arte, troca na mesma rodada, mesmos tiros restantes, retorno ao Clássico ao bloquear o terreno e recuperação ao tentar novamente. A recarga recuperou o último tema escolhido.
- **FR-003 e FR-004.** Capturas do Triângulo em escala de jogo confirmaram a composição do terreno, a leitura da marcação e as quatro opções no seletor. A bolita escolhida foi restaurada após recarga. Em celular emulado, o campo expandido em paisagem conservou a proporção e a jogabilidade. O desenho usa posição e raio do corpo, e as marcações de autoria identificam a bolita de tiro.
- **FR-005.** Dois clientes com um servidor NestJS local criaram e entraram na mesma sala Cova, iniciaram a partida com temas diferentes, alternaram o tema no mesmo canvas sem mudar turno ou tiros e reconectaram a pessoa convidada. Em uma sessão local, a câmera simulada alimentou o detector em ambos os visuais.
- **Verificação automatizada.** `yarn workspace @guess-my-move/web test:marbles-controls` passou com 137 testes. O build do frontend e `yarn sdd:check` passaram. O check completo local encontrou uma restrição de cache executável do SWC no sandbox do NestJS e será coberto pelo gate da PR no executor do GitHub.

## Comparação com a linha de base

O teste exploratório usou Chromium headless no mesmo host, com webcam simulada, `?delegate=cpu` e resolução interna do campo de 800 × 600. Em cada viewport, abriu uma rodada de Triângulo, esperou o rastreador aceitar frames e amostrou 2,5 segundos de intervalos de `requestAnimationFrame`. A primeira entrada foi a versão pública `ea0e26f`. O Clássico e o Realista seguintes são da mesma candidata servida pelo preview do build. A requisição de terreno foi bloqueada e liberada antes da seleção bem-sucedida do Realista para conferir recuperação. Os números caracterizam o host de teste.

| Viewport   | Mediana e p95 públicos | Mediana e p95 do Clássico candidato | Mediana e p95 do Realista candidato |
| ---------- | ---------------------: | ----------------------------------: | ----------------------------------: |
| 1440 × 900 |       133,3 e 283,4 ms |                     66,7 e 100,0 ms |                     66,7 e 133,4 ms |
| 390 × 844  |        50,1 e 100,0 ms |                     83,3 e 116,7 ms |                     66,6 e 133,4 ms |

Os cinco arquivos WebP somam 152.496 bytes e só são solicitados ao usar o Realista. O terreno permanece em um fundo estático e o Canvas redesenha os corpos e as marcações.

## Limites e publicação

Nenhuma configuração medida nesse ensaio alcançou 60 FPS. A emulação, a webcam simulada e uma amostra curta de quadros limitam o uso desses números. Seguem em aberto a comparação em Android e iPhone físicos, a resposta da mira com gestos reais e o aceite do desempenho. A issue #206 permanece aberta para a matriz de dispositivos. A entrega para teste no piloto usa o Clássico por padrão e mantém o Realista opcional.

Conferir a publicação pelo SHA referenciado no HTML público, pelos recursos WebP da mesma revisão e pela seleção do Realista em uma partida real servida pelo piloto.

## Gate 3 — Convergência validada

- **Veredito:** pendente de integração e confirmação no piloto autorizado.
