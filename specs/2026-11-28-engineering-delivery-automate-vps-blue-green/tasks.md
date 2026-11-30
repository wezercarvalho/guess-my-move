# Tarefas — Deploy blue-green na VPS

## Implementação

- [x] T001 [US-001] [FR-001] Reproduzir em teste builds ausentes ou de SHAs divergentes e versionar a receita das duas imagens e o gatilho após CI.
- [x] T002 [US-002] [FR-004, FR-006, FR-007] Testar primeiro a criação durante drenagem e reversão. Integrar o estado de publicação ao orçamento de salas compartilhado.
- [x] T003 [US-002] [FR-003, FR-004] Testar primeiro acesso por código, convite e reconexão em ambos os jogos durante troca. Implementar descoberta de slot e roteamento de WebSocket.
- [x] T004 [US-003] [FR-005] Testar recarga no lobby, ciclo de recargas e uma partida aberta durante troca. Integrar os recursos e o manifesto versionados.
- [ ] T005 [US-001] [FR-002, FR-003] Testar falha de assinatura de host, privilégio negado e candidata com erro. Integrar identidade dedicada e pré-testes privados.
- [x] T006 [US-004] [FR-006, FR-007, FR-008] Testar trava, segunda entrega, falhas parciais, drenagem e retorno de novas salas ao slot anterior. Implementar controlador, retenção e visibilidade.
- [ ] T007 [US-004] [FR-003, FR-005, FR-006, FR-007] Exercitar troca, integração da migração inicial, dois jogos, falha de candidata, reversão e HTTPS. Registrar avisos, CPU, memória, duração, efeitos nas salas e pendências para validação conjunta.

- [x] T008 [US-002, US-004] [FR-006, FR-007, FR-009] Reproduzir a perda de afinidade HTTP e verificar em Docker rootless a origem das rodadas após troca e reversão, o bloqueio de novas criações no slot em drenagem e a contagem de rodadas recuperáveis.
- [x] T010 [FR-010] Preparar o receptor de escopo restrito, a verificação do arquivo antes da carga e os limites dos slots do Docker padrão.
- [x] T011 [FR-011] Permitir pausar admissões e preservar as sessões em curso. Consultar a contagem protegida nos slots.
- [ ] T012 [FR-010, FR-011, SC-006] Instalar na VPS, verificar uma entrega atestada, esperar os slots anteriores drenarem, trocar o roteador e conferir o painel.

## Evidências previstas

- SC-001: execução CI, metadados das imagens e falha privada, T001 e T005.
- SC-002 e SC-003: testes de transporte e cliente contra dois slots, T002 a T004.
- SC-004: testes do controlador e exercício com duas entregas e reversão, T006 e T007.
- SC-005 e NFR-001 a NFR-003: smoke HTTPS, verificação dos avisos, controles de segredo e capacidade, T005 a T007.
- SC-006: validação da conta de publicação, entrega atestada, Docker e painel da VPS, T010 a T012.

## Análise de consistência

- **Status:** aprovada para os incrementos em ambiente isolado.
- **Revisor:** autor do plano.
- **Data:** `2026-11-28`
- **Lacunas:** confirmar acesso, configuração real e evidências de operação no alvo antes da instalação inicial aprovada no CQ-003.

## Gate 2 — Plano e tarefas

- **Status:** aprovado para desenvolvimento isolado dentro das decisões já autorizadas.
- **Aprovador:** mantenedor, Wezer Carvalho.
- **Data:** `2026-11-28`
- **Artefatos aprovados:** abordagem discutida em voz, registrada em `plan.md` e `tasks.md`. O detalhamento dos arquivos foi feito posteriormente.
- **Referência:** [registro da autorização na issue #181](https://github.com/wezercarvalho/guess-my-move/issues/181#issuecomment-7236354390).
- **Exceções:** nenhuma ao test-first. A aprovação é antecipada e limitada ao escopo discutido. A primeira migração e o aceite final são decisões independentes.
