# Validação

## Estado

- **Spec:** [spec.md](spec.md).
- **Status:** implementação validada em ambiente isolado.
- **Constituição:** 1.0.0.
- **Executor/revisor:** Codex. Mantenedor responsável pelo merge e pela migração administrativa.
- **Data:** 2026-11-30.
- **Commit:** `cf939cf366b40e4dbcfb180b87cdbba141947d80` para os ensaios de imagem e integração; a PR acrescenta estas evidências.

## Evidências por requisito

- **FR-001:** T001. Manifesto e imagem verificados com Nginx. O experimento conferiu 27 arquivos nas rotas canônica e versionada em cada etapa. Os testes recusam HTML legado, CSS ausente e aviso divergente.
- **FR-002:** T002. O controlador foi exercitado com roteador e Nginx reais, primeiro com HTML legado interceptado na rota pública de teste e depois com os arquivos da revisão. A primeira tentativa voltou ao slot azul mantendo o candidato registrado; a segunda confirmou o slot verde. O teste do controlador também cobre retomada depois de uma interrupção entre troca e confirmação.
- **FR-003:** T003. O teste de entrega simula espera e publicação, prazo excedido e revisão substituída. Somente a publicação confirmada retorna zero.
- **FR-004:** T001 e T003. O Compose versionado foi aceito pelo `check-config`; a configuração legada normalizada foi recusada. O teste de entrega confirma que um receptor antigo barra a execução antes da transferência.

## Comandos e demonstrações

| Verificação                                                                                                                                               | Resultado                                                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `yarn sdd:check`                                                                                                                                          | PASS. Estrutura, gates, cobertura e links.                                                                                       |
| `yarn test:gates`                                                                                                                                         | PASS. 262 testes, incluindo os 11 testes de deploy.                                                                              |
| `bash deploy/build-images.sh "$(git rev-parse HEAD)"`                                                                                                     | PASS no commit de implementação. Imagens frontend e servidor conferidas pelo script, incluindo smoke do servidor compilado.      |
| `bash deploy/test-two-slots.sh e12ef6fec2f69f3e65e0a335eb753ec0e18f5617 "$(git rev-parse HEAD)" gmm-deploy-test:e12ef6fec2f69f3e65e0a335eb753ec0e18f5617` | PASS no commit de implementação. Cartas, Bolita, Teia Urbana, troca, drenagem e reversão.                                        |
| `node deploy/operate.mjs check-config "$GMM_REVISION"`                                                                                                    | PASS para o Compose versionado com ambiente de teste. A receita legada normalizada retornou erro de versão incompatível.         |
| Ensaio isolado com duas imagens frontend, `createReleaseRouter` e um proxy de teste                                                                       | PASS. HTML legado após a troca causou reversão; os arquivos da candidata passaram pela rota pública simulada após nova promoção. |

## Constitution Check final

A promoção usa a trava de operação existente, mantém a afinidade e não amplia os comandos permitidos ao receptor além do protocolo de verificação. Os testes não acessam segredos nem sessões reais. Os conteúdos de licença vêm do inventário compilado.

## Gate 3 — Convergência validada

O mantenedor aprovou antecipadamente os gates e autorizou abrir a PR. O veredito proposto para a implementação é aprovado, com aceite final pelo merge após os checks do head. A instalação administrativa do Compose e do receptor compatíveis antecede o merge que ativa o novo fluxo. A confirmação em HTTPS de produção será feita pelo próprio workflow após a promoção. A VPS pública e suas partidas não foram alteradas pelos ensaios.
