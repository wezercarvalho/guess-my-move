# Validação

## Estado

- **Spec:** 2026-12-03-frontend-bolita-realistic-theme
- **Status:** aprovado com risco aceito no escopo desktop
- **Constituição:** 1.0.0
- **Executor/revisor:** Codex
- **Commit:** `a580e58490167039b754538471fde2755acb1426`
- **Data:** 2026-12-03, horário de São Paulo

## Evidências por requisito

| Requisito | Tarefa           | Evidência                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Resultado |
| --------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| FR-001    | T003             | Pareamento no Chromium com as duas opções, Clássico como padrão em sessão nova, alternância na mesma rodada e preservação da contagem de tiros. [PR #212](https://github.com/wezercarvalho/guess-my-move/pull/212#issuecomment-7368881128)                                                                                                                                                                                                                         | PASS      |
| FR-002    | T003             | Teste público de falha do terreno com retorno ao Clássico e leitura da preferência persistida após a troca do rótulo. Medição com zero bytes da arte do Detalhado enquanto o Clássico está selecionado. [PR #216](https://github.com/wezercarvalho/guess-my-move/pull/216)                                                                                                                                                                                         | PASS      |
| FR-003    | T002             | Campo 4:3 em escala de jogo, indicador da bolita ativa, apelidos e cores de autoria nos dois clientes. A rolagem, o rastro e as imagens em movimento foram conferidos no Triângulo. [Indicador](https://github.com/wezercarvalho/guess-my-move/pull/213) · [Rolagem](https://github.com/wezercarvalho/guess-my-move/pull/214#issuecomment-7371711451) · [Reação da terra](https://github.com/wezercarvalho/guess-my-move/pull/215#issuecomment-7372657741)         | PASS      |
| FR-004    | T004             | Comum, Leiteira, Olho de gato e Ferro foram selecionados e tiveram imagens distintas durante quatro jogadas na revisão pública. O seletor conserva Comum como padrão e persiste a opção escolhida. [PR #212](https://github.com/wezercarvalho/guess-my-move/pull/212) · [Rolagem dos quatro materiais](https://github.com/wezercarvalho/guess-my-move/pull/214#issuecomment-7371711451)                                                                            | PASS      |
| FR-005    | T003, T004       | Uma partida local foi verificada na publicação. Dois clientes públicos jogaram Triângulo e Cova, com temas locais e autoria correta. A validação incluiu troca de tema, reconexão, gestos com MediaPipe e execução da jogada pela simulação existente. [Publicação e Cova online](https://github.com/wezercarvalho/guess-my-move/pull/212#issuecomment-7368881128) · [Entrega da revisão](https://github.com/wezercarvalho/guess-my-move/actions/runs/47212843603) | PASS      |
| NFR-001   | T001, T005, T006 | Comparação pareada do Clássico e do Detalhado com câmera e MediaPipe ativos no desktop. Carga de arte verificada e limites de interpretação abaixo. [Amostras](evidence/desktop-results.json)                                                                                                                                                                                                                                                                      | PASS      |

## Medição no desktop

A medição usou Chromium headless 159.0.8154.6 em Linux x86-64, dois vCPUs AMD EPYC 9354P, GPU desabilitada e MediaPipe CPU. A janela foi de 1440 × 900 e o canvas interno de 800 × 600. A câmera ativa recebeu uma fonte reproduzível de 640 × 480 a 24 Hz, com deslocamentos de uma imagem de mão usada nos testes do MediaPipe. Cada teste começou com um contexto novo e sem preferência ou cache de requisições do navegador. [Fixture dos testes do MediaPipe](https://storage.googleapis.com/mediapipe-assets/thumb_up.jpg)

Foram três pares de sessões em salas de Triângulo, alternando a ordem. O ensaio esperou o primeiro cursor, acompanhou seis deslocamentos por tema em cada par e observou 4,7 segundos de mira e 3,2 segundos em torno de um tiro de 1.050 unidades/s. O primeiro cursor é medido a partir do pedido de câmera. A resposta da mira é uma estimativa do envio do quadro simulado ao início do desenho do cursor. O tempo de quadro usa intervalos de `requestAnimationFrame`; 25 ms é o limiar usado para contar intervalos atrasados em relação a 60 Hz. O custo de desenho usa o trecho síncrono instrumentado no Canvas, em separado da apresentação de pixels e do custo total da GPU.

| Métrica                                                                   |        Clássico |       Detalhado |
| ------------------------------------------------------------------------- | --------------: | --------------: |
| Arte exclusiva do tema                                                    |         0 bytes |   152.496 bytes |
| Da navegação até o primeiro cursor, incluindo preparação da sala, mediana |        2.576 ms |        2.649 ms |
| Da ativação da câmera até o primeiro cursor, mediana                      |        1.325 ms |        1.231 ms |
| Resposta da mira, mediana / p95, 18 deslocamentos por tema                | 63,5 / 158,9 ms | 59,6 / 178,1 ms |
| Intervalo de quadro na mira, mediana / p95                                |  16,7 / 50,1 ms |  16,7 / 66,6 ms |
| Intervalos atrasados na mira                                              | 205/463 (44,3%) | 206/452 (45,6%) |
| Intervalo de quadro durante a jogada, mediana / p95                       |  16,7 / 83,4 ms |  16,8 / 66,8 ms |
| Intervalos atrasados durante a jogada                                     | 115/245 (46,9%) | 134/279 (48,0%) |
| Trecho síncrono do Canvas durante a jogada, mediana / p95                 |    0,1 / 0,9 ms |    0,2 / 1,8 ms |

### Reprodução

Use Node.js, Playwright 1.64.1 e Chromium. Configure `BOLITA_PLAYWRIGHT` com o caminho do módulo Playwright caso esteja instalado fora da árvore do repositório, e `BOLITA_CHROMIUM` com o executável se usar uma instalação externa. O script verifica o SHA público original. Use `BOLITA_REVISION` para medir uma nova publicação e `BOLITA_ORIGIN` para outro ambiente que use URLs de release.

```sh
curl -fsSL https://storage.googleapis.com/mediapipe-assets/thumb_up.jpg -o /tmp/bolita-fixture.jpg
node specs/2026-12-03-frontend-bolita-realistic-theme/evidence/desktop-benchmark.cjs /tmp/bolita-fixture.jpg /tmp/bolita-desktop.json
```

O SHA-256 da imagem usada foi `5d673c081ab13b8a1812269ff57047066f9c33c07db5f4178089e8cb3fdc0291`. O relatório contém somente tempos, contadores e configuração. [Roteiro](evidence/desktop-benchmark.cjs) · [Amostras](evidence/desktop-results.json)

### Limites da medição

O custo síncrono p95 do Canvas foi de 1,8 ms no Detalhado, com 0,9 ms no Clássico. A mediana do cursor ficou próxima nos dois temas e a cauda foi mais alta no Detalhado. Os intervalos atrasados em ambos indicam que o ensaio não demonstrou 60 FPS sustentados. O resultado caracteriza a revisão no Chromium controlado, com webcam simulada e GPU desabilitada. A fonte física e a latência percebida em aparelhos mobile serão validadas na [issue #217](https://github.com/wezercarvalho/guess-my-move/issues/217). O Clássico segue como padrão e opção de recuperação.

## Gate 3 — Convergência validada

- **Veredito:** aprovado com risco aceito
- **Aprovador:** wezercarvalho (maintainer)
- **Data:** 2026-12-03
- **Escopo aprovado:** encerramento da entrega gráfica desktop da Bolita, com os visuais Clássico e Detalhado, os quatro materiais, os marcadores, a rolagem e os efeitos de terra.
- **Riscos aceitos:** a meta de 60 FPS é referência exploratória. A entrega usa o Detalhado como opção, com Clássico por padrão. A validação em aparelhos mobile e evoluções de renderização foram postergadas por decisão do mantenedor.
- **Observações:** o mantenedor aprovou os incrementos e autorizou concluir as pendências para avançar à Teia Urbana. A conferência usou a revisão pública do Detalhado e os resultados documentados acima. Bolitão, Retrô e escolha de cores são evoluções posteriores.
