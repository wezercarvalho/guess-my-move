# Validação — Deploy blue-green na VPS

## Ambiente e resultado

Em 29 de novembro de 2026, foi executada uma troca em dois pares reais de contêineres na VPS de desenvolvimento, conectados por uma rede Docker descartável. As revisões das imagens foram `997e5ae1231a518e4df1c00e0c142f119510362a` e `6536c904aaa3115ce8914f075119c95280fc401e`. A primeira foi um commit local de homologação com a mesma árvore da segunda. A porta pública, o Traefik e o Compose do piloto não participaram do teste.

| Requisito | Tarefa     | Evidência isolada                                                                                                                                                                               | Estado           |
| --------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| FR-001    | T001       | Build Docker de Nginx e NestJS e conferência do rótulo de revisão nos dois artefatos. Workflow configurado na branch.                                                                           | PASS             |
| FR-002    | T005       | Chave dedicada e known hosts pinado no script. Comando forçado com conta e daemon dedicados na receita. O handshake com a conta real segue pendente.                                            | Pendente no alvo |
| FR-003    | T003, T005 | Cinco páginas, JavaScript versionado, ativos MediaPipe e mapa, API e namespaces Socket.IO testados antes da promoção. Simulação de candidata com falha mantém a ativa.                          | PASS isolado     |
| FR-004    | T002, T003 | Partidas iniciadas em Bolinhas e Arranha-Teia antes da troca, convites para salas existentes e reconexão. Novas salas surgiram no slot ativo.                                                   | PASS isolado     |
| FR-005    | T004       | O teste de integração buscou um ativo antigo durante a drenagem. O teste do frontend cobre recarga por revisão, proteção contra repetição e bloqueio de criação quando a versão é desconhecida. | PASS isolado     |
| FR-006    | T002, T006 | Com quatro salas no slot anterior, a segunda entrega aguardou. O teste do controlador demonstra retirada condicionada à contagem e à janela de reversão.                                        | PASS isolado     |
| FR-007    | T002, T006 | A reversão restaurou criações no slot azul. As duas salas criadas no verde permaneceram lá. Perda do processo implica perda das suas salas em memória.                                          | PASS isolado     |
| FR-008    | T006       | Operação desliga somente os serviços do slot. As imagens ficam locais. Recuperação depois de retirar o slot exige subir uma revisão ainda retida.                                               | PASS isolado     |

## Amostra de recursos

Ao final do cenário com os quatro contêineres, a amostra registrou 65,12 MiB e 57,5 MiB nos servidores, mais 8,51 MiB e 2,63 MiB nos frontends. O total foi de cerca de 134 MiB. A soma instantânea de CPU ficou em cerca de 2,1% de um núcleo. A amostra é de teste funcional e ainda falta medir capacidade com carga representativa no alvo.

## Reprodução

- `bash deploy/build-images.sh SHA_DO_CHECKOUT` para cada revisão e build do alvo Docker `build` para o executor.
- `bash deploy/test-two-slots.sh SHA_AZUL SHA_VERDE IMAGEM_DE_TESTE`.
- `node --test deploy/*.test.mjs` para falha de candidata, retenção da sala, retorno ao slot anterior e a seleção de rotas.
- [Procedimento do piloto](../../docs/development-context/delivery/vps-pilot.md) para instalação inicial, teste conjunto e reversão.

## Gate 3

**Status:** pendente. O teste conjunto requer acesso ao daemon de produção, confirmação da conta de entrega e do Traefik, preservação dos avisos atuais, teste de câmera real, verificação da primeira instalação com piloto vazio, carga representativa e decisão do mantenedor. O workflow fica desabilitado para entrega à VPS até esse aceite.

## Migração para o Docker padrão

- Os testes de entrega verificam que uma revisão antiga ou um arquivo sem atestação não chega ao Docker e que a preparação inicial não promove o artefato. A regra de acesso foi validada com `visudo`.
- A configuração dos dois slots foi exercitada no Docker padrão local. Permanecem pendentes a instalação administrativa na VPS, a primeira validação com atestação real, a drenagem do rootless e a validação da aplicação no painel.
