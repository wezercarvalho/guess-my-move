# Tarefas — Aproximar o Detalhado da Teia Urbana da capa do jogo

Formato: `- [ ] T001 [P?] [US?] [FR/NFR?] Ação verificável — arquivos, dependência e evidência`

## Preparação

- [x] T001 [NFR-003] Fixar os pontos de vista e registrar as capturas do Clássico e do Detalhado anterior, com contagem de desenho — `apps/web/scripts/benchmark-swing-visual.mjs`.

## Fundamentos

- [x] T002 [US-002] [FR-006] [FR-007] Testar e criar o relógio compartilhado, parado com movimento reduzido, sem alterar mapa, câmera e Clássico — `cityRenderer.ts` e `swingVisual.ts`.
- [x] T003 [US-002] [FR-009] Testar e implementar a preparação dos materiais em segundo plano, com descarte de pedidos antigos e retorno em falha — `cityRenderer.ts`, após T002.
- [x] T004 [US-002] [FR-008] Testar e implementar a redução de nitidez por etapas, com retorno quando não há ganho e retomada após folga — `nightCity/frameBudget.ts`.

## Incremento US-001 — Reconhecer a capa durante o jogo

- [x] T005 [US-001] [FR-001] Desenhar céu, nuvens, poente e névoa — `nightCity/sky.ts` e `atmosphere.ts`.
- [x] T006 [US-001] [FR-002] Testar e gerar as famílias de fachada com relevo, interior e térreo — `nightCity/facadeGeometry.ts` e `facades.ts`.
- [x] T007 [US-001] [FR-003] Testar e distribuir equipamentos e antenas dentro do contorno — `nightCity/rooftopLayout.ts` e `roofs.ts`.
- [x] T008 [P] [US-001] [FR-004] [FR-006] Testar e gerar vias, material molhado, trânsito, postes e árvores — `nightCity/streetNetwork.ts`, `roadSurface.ts`, `traffic.ts` e `streetLife.ts`.
- [x] T009 [P] [US-001] [FR-001] [FR-005] Testar e desenhar o horizonte e a teia trançada com seus estados — `nightCity/skyline.ts` e `webs.ts`.
- [x] T010 [US-001] [NFR-004] [SC-001] Comparar a cena integrada com a capa nos mesmos pontos de vista e ajustar, após T005 a T009.

## Convergência

- [x] T011 [NFR-002] [NFR-003] [SC-003] Registrar desenho, triângulos, criação e bytes transferidos — `evidence/`.
- [x] T012 [FR-007] [FR-009] [SC-002] Rodar os checks oficiais e o smoke de preparação.
- [x] T013 [SC-001] [SC-003] Atualizar o guia do jogo, a spec da Hora azul e a validação.
- [ ] T014 [NFR-001] Medir os dois percursos em GPU física com câmera real — acompanhada na #221.

## Cobertura

| Requisito/história | Tarefas     | Evidência                                     |
| ------------------ | ----------- | --------------------------------------------- |
| US-001             | T005 a T010 | Capturas comparadas com a capa                |
| US-002             | T002 a T004 | Testes do relógio, da preparação e da nitidez |
| FR-001             | T005, T009  | Capturas da avenida e do horizonte            |
| FR-002             | T006        | Testes de geometria e capturas                |
| FR-003             | T007        | Testes de disposição e capturas               |
| FR-004             | T008        | Testes de vias e trânsito e capturas          |
| FR-005             | T009        | Testes dos estados da teia e capturas         |
| FR-006             | T002, T008  | Testes com movimento reduzido                 |
| FR-007             | T002, T012  | Testes do renderizador e smoke                |
| FR-008             | T004        | Testes com quadros simulados                  |
| FR-009             | T003, T012  | Testes de corrida e falha e smoke             |
| NFR-001            | T014        | Medição pendente em GPU física                |
| NFR-002            | T011        | Bytes do módulo e requisições                 |
| NFR-003            | T001, T011  | Contagem por captura                          |
| NFR-004            | T010        | Revisão dos recursos                          |
| SC-001             | T010, T013  | Imagens de comparação                         |
| SC-002             | T012        | Resultado dos testes                          |
| SC-003             | T011, T013  | [Validação](validation.md)                    |

## Dependências

T002 a T004 habilitam a cena. T005 a T009 mexem em arquivos separados e podem andar juntos. T010 depende da cena completa. T014 depende de um computador com GPU e não impede a revisão da PR.

## Análise de consistência

- **Status:** aprovada
- **Revisor:** agente implementador
- **Data:** `2026-12-26`
- **Lacunas:** nenhuma de cobertura. T014 fica aberta e está declarada como limitação.

## Gate 2 — Plano e tarefas aprovados

- **Status:** aprovado
- **Aprovador:** mantenedor, @wezercarvalho
- **Data:** `2026-12-25`
- **Artefatos aprovados:** a direção de `plan.md` e `tasks.md`, com testes até a PR ficar estável
- **Referência:** autorização na sessão de desenvolvimento: "Pode realizar a evolução visual." e "Pode realizar os testes até deixar estável."
- **Exceções:** nenhuma para iniciar a implementação.
- **Observações:** a autorização veio antes da redação deste plano e destas tarefas. O texto é submetido ao mantenedor na PR.
