# Validação

## Estado

- **Spec:** [spec.md](spec.md)
- **Status:** aprovado sob condição dos checks finais e do merge autorizado.
- **Constituição:** 1.0.0
- **Data:** 2026-12-01
- **Executor/revisor:** Codex em execução local e GitHub Actions na revisão proposta.
- **Commit:** base publicada `e1bef5b`. Implementação no ramo `feat/191-padronizar-telas`; a [PR #196](https://github.com/wezercarvalho/guess-my-move/pull/196) registra o SHA final e seus checks.

## Evidências por requisito

| Requisito | Tarefas    | Evidência                                                                                                                                                                                                                                             | Resultado |
| --------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| FR-001    | T001, T004 | Chromium selecionou Triângulo por teclado. As miniaturas carregaram localmente e os cartões mediram ao menos 44 px de altura. A lista empilhou a 320 e 390 px e os cartões ficaram lado a lado a 1440 px.                                             | PASS      |
| FR-002    | T002, T004 | A troca de modo, adversário, dificuldade e gesto atualizou o resumo. A ação de início ficou visível a 390 × 844 no estado testado e abriu a partida contra o bot com o modo e nível escolhidos.                                                       | PASS      |
| FR-003    | T003, T004 | O backend compilado recebeu dois navegadores. O anfitrião criou sala em Cova, o convidado entrou por código, ambos confirmaram prontidão e iniciaram a partida. Ativação sintética, parada e câmera negada foram conferidas. O link voltou à inicial. | PASS      |

## Comparativos

As imagens mostram a versão anterior à esquerda e a revisão candidata à direita.

- Local em [390 px](evidence/local-390.webp) e [1440 px](evidence/local-1440.webp).
- Online em [390 px](evidence/online-390.webp) e [1440 px](evidence/online-1440.webp).
- [Cenários executados no Chromium](evidence/chromium.json), sem estouro horizontal a 320, 390 ou 1440 px.

O teste usou câmera sintética e simulou a recusa independentemente. A interação com gestos de uma webcam física fica para conferência no piloto. As miniaturas ilustram o objetivo de cada modo. A física e o desenho efetivo do jogo seguem com o motor existente.

## Verificações

- A asserção de descrição acessível falhou na base. Os 33 testes da tela passaram com a implementação.
- O build local compilou os workspaces e gerou o inventário de licenças com as resoluções efetivas.
- O teste de inventário falhou antes do ajuste e passou após ele. A auditoria de dependências ficou com zero alertas, inclusive após as correções de `tar` e `ws`.
- O pré-push registrou SDD, formatação, tooling, tipos, lint e auditorias. O GitHub Actions verifica novamente os gates da revisão final.

## Gate 3 — Convergência validada

- **Veredito:** aprovado
- **Aprovador:** wezercarvalho (maintainer, autorização de merge após a validação)
- **Data:** 2026-12-01
- **Escopo aprovado:** FR-001 a FR-003, NFR-001 e NFR-002, SC-001 a SC-003, primeira entrega de preparação da Bolita.
- **Riscos aceitos:** a validação automatizada usa câmera sintética. A conferência visual e de gestos do mantenedor acontece no piloto.
- **Observações:** aceite condicionado aos checks e à integração da PR #196. O mantenedor autorizou testar e fazer o merge ao concluir. O deploy deve ser verificado pela revisão servida no domínio do piloto.

## Conferência de conexões no piloto

O primeiro smoke após o deploy de `721892e` detectou uma tentativa de conexão do SDK de visão com `odml.pa.googleapis.com` ao inicializar a câmera. A Bolita recebeu a mesma política `connect-src 'self'` já usada pelo Violão no Ar. O teste estrutural verifica a política antes do carregamento do detector. O E2E confere novamente câmera sintética, bloqueio de conexões externas e Socket.IO na origem da aplicação.
