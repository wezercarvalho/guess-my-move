# Validação — Aproximar o Detalhado da Teia Urbana da capa do jogo

## Estado

- **Spec:** [spec.md](spec.md)
- **Status:** em andamento
- **Constituição:** 1.0.0
- **Data:** `2026-12-26`
- **Executor/revisor:** agente implementador, com revisão independente do código por agentes
- **Commit:** `4c478fc45177368085cc315d387da9ede9f666c4`

## Resumo do resultado

O Detalhado passou a mostrar os elementos que definem a capa: céu azul com poente, fachadas com interior aceso, terraços ocupados, avenida molhada com trânsito e árvores, horizonte e teia trançada. Mapa, física, controles e Clássico continuam iguais. Testes, build e smoke passaram. **A fluidez em GPU física não foi medida**, porque este ambiente não tem placa de vídeo. Por isso a spec continua em `implementing` e o Clássico continua o padrão.

## Conclusão das tarefas

- **Concluídas:** 13
- **Pendentes:** 1, a T014, medição em GPU física com câmera real, acompanhada na [#221](https://github.com/wezercarvalho/guess-my-move/issues/221)
- **Evidência:** [tasks.md](tasks.md)

## Evidências por requisito

| Requisito | Tarefas    | Evidência                                                                                                                      | Resultado |
| --------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------ | --------- |
| FR-001    | T005, T009 | [Antes e depois](evidence/antes-depois.webp), [rua e horizonte](evidence/rua-e-horizonte.webp) e `skyline.test.ts`             | PASS      |
| FR-002    | T006       | `facadeGeometry.test.ts`: quatro famílias, relevo em todas, sem faces sobrepostas e parede no plano da colisão                 | PASS      |
| FR-003    | T007       | `rooftopLayout.test.ts`: peças dentro do contorno e nenhuma em construções com menos de 8 m                                    | PASS      |
| FR-004    | T008       | `streetNetwork.test.ts`, `roadSurface.test.ts`, `streetLife.test.ts`, `traffic.test.ts` e `streets.test.ts`                    | PASS      |
| FR-005    | T009       | `webs.test.ts`: lançamento, balanço, puxão, soltura e âncora no céu                                                            | PASS      |
| FR-006    | T002, T008 | `blueHourDetail.test.ts` e `cityRenderer.test.ts`: o relógio para e acompanha a preferência com o jogo aberto                  | PASS      |
| FR-007    | T002, T012 | `cityRenderer.test.ts`: mesma cena e câmera nas trocas. Smoke com troca durante a teia ativa e partida em dupla                | PASS      |
| FR-008    | T004       | `frameBudget.test.ts` e `cityRenderer.test.ts`: queda em etapas, retorno sem ganho, retomada após folga e restauração na troca | PASS      |
| FR-009    | T003, T012 | `swingVisual.test.ts` e `cityRenderer.test.ts`: segundo plano, desistência, falha e nova tentativa                             | PASS      |
| NFR-001   | T014       | Exige GPU física, indisponível neste ambiente                                                                                  | BLOCKED   |
| NFR-002   | T011       | Módulo único de 112.703 bytes, 36.292 em gzip. O smoke confirma a carga somente ao escolher o Detalhado                        | PASS      |
| NFR-003   | T001, T011 | [Medições](evidence/medicoes-software.json) nas 16 capturas                                                                    | PASS      |
| NFR-004   | T010       | Nenhuma imagem ou fonte externa nova. Câmera e atribuição do OpenStreetMap sem alteração                                       | PASS      |

## Histórias e critérios de aceitação

| História/cenário        | Demonstração                                                                                                        | Resultado |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- | --------- |
| US-001 / cenário 1      | [Capa ao lado do jogo](evidence/capa-e-jogo.webp) e a segunda linha de [antes e depois](evidence/antes-depois.webp) | PASS      |
| US-001 / cenário 2      | Fachadas próximas na primeira e na terceira linha de [antes e depois](evidence/antes-depois.webp)                   | PASS      |
| US-001 / cenário 3      | Terraços em [antes e depois](evidence/antes-depois.webp) e teste do contorno                                        | PASS      |
| US-001 / cenário 4      | Testes de estado em `webs.test.ts`. A percepção em movimento não foi avaliada por uma pessoa                        | PASS      |
| US-002 / cenários 1 e 2 | Sequências de quadros simuladas em `frameBudget.test.ts`                                                            | PASS      |
| US-002 / cenário 3      | `cityRenderer.test.ts` mostra o Clássico durante a preparação                                                       | PASS      |

## Comandos executados

| Comando exato                                                                        | Data       | Resultado | Evidência/observação                                         |
| ------------------------------------------------------------------------------------ | ---------- | --------- | ------------------------------------------------------------ |
| `yarn lint`                                                                          | 2026-12-26 | PASS      | Sem apontamentos                                             |
| `yarn workspace @guess-my-move/web typecheck`                                        | 2026-12-26 | PASS      | Sem erros                                                    |
| `yarn vitest run --maxWorkers=1 src/swing`, em `apps/web`                            | 2026-12-26 | PASS      | 390 testes em 38 arquivos                                    |
| `yarn build`                                                                         | 2026-12-26 | PASS      | Todos os workspaces                                          |
| `yarn workspace @guess-my-move/web smoke:swing-preparation`                          | 2026-12-26 | PASS      | Chromium 156.0.8078.4, WebGL por software e câmera sintética |
| `yarn workspace @guess-my-move/web benchmark:swing-visual --capture-only --software` | 2026-12-26 | PASS      | 16 capturas com contagem de desenho                          |
| `yarn sdd:check` e `yarn docs:format:check`                                          | 2026-12-26 | PASS      | Documentos desta entrega                                     |

`yarn check:all`, `yarn test:coverage` e `yarn licenses:inspect` completos rodam no `pr-gate` da PR.

## Medições e benchmark

- **Protocolo e amostra:** Chromium com WebGL por software e dois processadores. A contagem de desenho cobre as 16 capturas oficiais em 1280 × 800. O tempo no processador usa 120 quadros por amostra, com três amostras alternadas de cada visual na mesma página.

| Métrica                          |        Clássico |         Detalhado |
| -------------------------------- | --------------: | ----------------: |
| Chamadas de desenho por quadro   |           5 a 6 |           31 a 59 |
| Triângulos por quadro            | 11.603 a 11.627 | 230.047 a 281.123 |
| JavaScript por quadro, mediana   |    0,3 a 0,4 ms |      0,7 a 0,8 ms |
| JavaScript por quadro, p95       |    0,7 a 1,1 ms |      2,2 a 2,4 ms |
| Primeira troca, em segundo plano |               — |            573 ms |

- **Limitações:** o tempo da placa de vídeo não aparece nessas medições. Os números mostram que o Detalhado pesa pouco no processador, que também atende à detecção por câmera. Não permitem afirmar quantos quadros por segundo um aparelho real alcança.

## Validações estruturais e documentais

- **Links e catálogo:** spec no catálogo e ligada à Hora azul nos dois sentidos.
- **Contratos:** nenhum contrato de rede, física ou controle mudou.
- **Privacidade e segredos:** nenhuma alteração na câmera. Nenhuma chave ou requisição externa nova.
- **Fronteira de informação:** não se aplica à Teia Urbana.
- **UTF-8 e acentuação:** conferidos.
- **Alterações fora de escopo:** nenhuma.

## Constitution Check final

| Princípio/gate                          | Resultado | Evidência ou desvio aprovado                                                                                                               |
| --------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| I. Intenção antes da implementação      | PASS      | Direção autorizada antes do código. O texto da spec foi escrito durante o trabalho, desvio declarado no [plano](plan.md) e submetido na PR |
| II e III. Fonte única e rastreabilidade | PASS      | Matriz acima e revisão da Hora azul ligada                                                                                                 |
| IV e V. Testes e evidência              | PASS      | Cada módulo com regras próprias tem testes. O que falta medir está declarado                                                               |
| VI a VIII. Privacidade e operação       | PASS      | Sem dados novos. O Clássico é o retorno imediato                                                                                           |

## Convergência

- **Divergências encontradas:** a revisão independente confirmou nove defeitos, entre eles nitidez que nunca se recuperava, cena com falha que não podia ser repetida, reflexos encobertos pelo asfalto ao longe e faces sobrepostas nas quinas. Todos foram corrigidos.
- **Artefatos reabertos:** código, testes, FR-008 e plano.
- **Reexecuções:** testes, build, smoke, capturas e medições, todos depois das correções.

## Limitações e riscos residuais

| Limitação/risco                                                      | Impacto                                                                                  | Responsável    | Aceite             |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------- | ------------------ |
| Tempo de quadro em GPU física não medido                             | O Detalhado pode ficar lento em placas fracas. A redução de nitidez e o Clássico mitigam | @wezercarvalho | Pendente, #221     |
| Trânsito sem semáforo                                                | Carros podem se atravessar nos cruzamentos. É decoração, sem colisão                     | @wezercarvalho | Submetido no merge |
| Trânsito e nuvens em movimento são interpretação de quem implementou | Diferem do piloto parado                                                                 | @wezercarvalho | Submetido no merge |

## Gate 3 — Convergência validada

- **Veredito:** pendente
- **Aprovador:** mantenedor, @wezercarvalho
- **Data:** `2026-12-26`
- **Escopo aprovado:** nenhum ainda. O merge aceita o visual e os requisitos com PASS
- **Riscos aceitos:** nenhum ainda
- **Observações:** a promoção a `validated` depende da medição da NFR-001 na #221.
