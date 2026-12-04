# Tarefas do visual Hora azul em Midtown

## Issues

- [#220 — Arquitetura e seletor](https://github.com/wezercarvalho/guess-my-move/issues/220) acompanha T001 a T004.
- [#221 — Hora azul em toda Midtown](https://github.com/wezercarvalho/guess-my-move/issues/221) acompanha T005 a T007.
- [#222 — Feedback da teia e escalada](https://github.com/wezercarvalho/guess-my-move/issues/222) acompanha T008 e T009. T010 e T011 fecham o aceite integrado das três issues.

## Preparação

- [ ] T001 [NFR-002, NFR-003, SC-003] Fixar os dois percursos do protocolo do plano. Registrar os marcos, a sequência reproduzível de estados e a linha de base do Clássico com câmera ativa antes de alterar o desenho. Guardar somente métricas de quadro, rede e configuração.

## Incremento 1 — Arquitetura visual e seletor

- [ ] T002 [US-001] [FR-001, FR-003, FR-004, NFR-001] Escrever testes falhando para padrão, seleção, preferência, fallback, troca concorrente e sessão preservada. Confirmar falhas com Vitest no workspace web.
- [ ] T003 [US-001] [FR-001, FR-003, FR-004, NFR-001] Implementar o seletor na preparação e no campo, carregar o recurso visual sob demanda e aplicar a troca no renderizador compartilhado. Registrar a preferência após sucesso e liberar recursos ao desmontar.
- [ ] T004 [US-001] [FR-003, FR-004, SC-002] Rodar os testes direcionados. Integrar no fluxo real e demonstrar troca com teia ativa e dois clientes em visuais diferentes. Refatorar com a sessão e a câmera preservadas.

## Incremento 2 — Hora azul em toda Midtown

- [ ] T005 [US-002] [FR-002, FR-005] Escrever testes falhando para aplicação do visual em toda a geometria de Midtown, seleção previsível de materiais e simplificação dos detalhes à distância.
- [ ] T006 [US-002] [FR-002, FR-005, NFR-001] Aplicar céu, névoa, material de fachada, janelas e chão a toda Midtown. Adicionar decoração estática com alcance limitado e preservar a geometria jogável.
- [ ] T007 [US-002] [FR-002, FR-005, SC-001] Rodar os testes, integrar a aparência ao seletor e demonstrar a rota curta e os marcos da travessia. Revisar transições, leitura e custo de recursos e refatorar com testes verdes.

## Incremento 3 — Feedback da teia e escalada

- [ ] T008 [US-002] [FR-003, FR-006] Escrever testes falhando para distinguir ancoragem, balanço, puxão, soltura e contato de escalada com os snapshots atuais.
- [ ] T009 [US-002] [FR-003, FR-006] Integrar o feedback visual no Detalhado com leitura do estado de corda e agarre. Rodar testes direcionados, demonstrar o movimento em partida e revisar a legibilidade com a cena em Hora azul.

## Convergência

- [ ] T010 [FR-002, FR-004, NFR-002, NFR-003, SC-003] Medir o Detalhado e repetir Clássico com o protocolo e os critérios do plano. Testar troca repetida, ausência de download exclusivo no Clássico e cobertura na travessia longa.
- [ ] T011 [NFR-001, NFR-003, SC-001, SC-002, SC-003] Atualizar o guia do jogo. Rodar checks oficiais, smoke cooperativo e roteiro de gesto. Registrar evidências, limitações e veredito em `validation.md` para Gate 3.

## Cobertura

| Requisitos        | Tarefas                        | Evidência                                                   |
| ----------------- | ------------------------------ | ----------------------------------------------------------- |
| FR-001 e FR-004   | T002 a T004, T010              | Seleção, persistência, fallback, ciclo de vida e rede       |
| FR-002 e FR-005   | T005 a T007, T010              | Cobertura completa, roteiro de continuidade e arte estática |
| FR-003            | T002 a T004, T008 e T009       | Mesma física, câmera, teia ativa e sala                     |
| FR-006            | T008 e T009                    | Sequência comparativa de movimento                          |
| NFR-001 a NFR-003 | T001 a T003, T006, T010 e T011 | Revisão de arquitetura, protocolo e privacidade             |
| SC-001 a SC-003   | T004, T007, T010 e T011        | Vídeo da cena, teste cooperativo e relatório pareado        |

## Dependências

T001 precede mudança no renderizador. O incremento 1 habilita o incremento 2 e o feedback do incremento 3 usa a cena do incremento 2 para sua demonstração. A convergência depende das três entregas. A medição em GPU real acontece conforme o protocolo.

## Análise de consistência

- **Status:** aprovada
- **Revisor:** Codex
- **Data:** `2026-12-04`
- **Lacunas:** nenhuma de cobertura ou ordem. A linha de base e as medições do Detalhado são evidências previstas em T001 e T010.

## Gate 2 — Plano e tarefas aprovados

- **Status:** aprovado
- **Aprovador:** mantenedor, @wezercarvalho
- **Data:** `2026-12-04`
- **Artefatos aprovados:** `research.md`, `plan.md` e `tasks.md`
- **Referência:** autorização de implementar as três issues em um pacote e publicar no piloto, seguida de confirmação explícita dos gates nesta conversa.
- **Exceções:** nenhuma para iniciar a implementação.
