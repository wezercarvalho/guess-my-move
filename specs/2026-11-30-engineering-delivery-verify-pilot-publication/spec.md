---
id: 2026-11-30-engineering-delivery-verify-pilot-publication
title: Verificar a publicação do piloto por revisão
summary: Publicar os avisos com a imagem e confirmar a revisão pela URL pública antes de concluir a entrega.
slug: engineering-delivery-verify-pilot-publication
strategy: sdd
domain: engineering
capability: delivery
objective: verify-pilot-publication
status: validating
owners:
    - wezercarvalho
reviewers: []
aliases:
    - deploy dos avisos
    - publicação do piloto
code_paths:
    - deploy/
    - .github/workflows/pilot-images.yml
related_specs:
    - 2026-11-28-engineering-delivery-automate-vps-blue-green
    - 2026-11-16-engineering-governance-review-license-evidence
supersedes: []
branch: fix/pilot-verify-public-release
constitution_version: 1.0.0
created_at: 2026-11-30
updated_at: 2026-11-30
---

# Verificar a publicação do piloto por revisão

## Resumo

Entregar a página e os avisos de licença com a versão do jogo. O deploy comprova a publicação pelo endereço público sem depender de uma confirmação manual do jogador.

## Problema

Depois da integração da PR #187, a home e o CSS correspondiam à revisão nova, mas as URLs de atribuições serviam o HTML legado. O Compose do piloto montava dois arquivos de avisos da VPS sobre os da imagem e o pré-teste conferia o hash antigo.

## Objetivos

- Fazer a promoção depender da página, do CSS e dos avisos da imagem da candidata.
- Confirmar a revisão ativa e os arquivos pelo HTTPS público como parte da entrega.
- Distinguir entrega publicada, pendente, substituída e rejeitada.

## Fora de escopo

- Alterar política de licenças, acesso ou redistribuição do piloto.
- Alterar as regras de jogos ou migrar partidas entre processos.
- Dar ao GitHub Actions permissão de atualizar a configuração administrativa ou de acessar o Docker principal.

## Atores

- **Jogador:** recebe os arquivos de uma revisão compatível.
- **Mantenedor:** opera a configuração administrativa e acompanha a entrega.
- **GitHub Actions e receptor:** transferem as imagens, validam e promovem a revisão.

## Histórias de usuário

### US-001 — Subir uma revisão completa (P1)

Como mantenedor, quero que a entrega confira a mesma página aprovada no artefato e no site público.

1. Dada uma montagem que sobreponha os avisos, quando o operador validar a candidata, então a publicação é recusada antes da troca.
2. Dada uma falha no endereço público após a troca, quando o deploy terminar, então o slot anterior volta a receber novas partidas e a entrega falha.
3. Dada uma revisão aguardando espaço ou drenagem, quando a tentativa for enfileirada, então ela só fica verde se a publicação for comprovada dentro da janela do workflow.

## Requisitos funcionais

- **FR-001:** Gerar os arquivos de licença e seu manifesto no build da revisão. Validar conteúdo e disponibilidade nas rotas canônica e versionada antes da promoção.
- **FR-002:** Confirmar a revisão ativa e seus arquivos pelo HTTPS público. Restaurar o slot anterior se a checagem falhar e manter o acesso às sessões já vinculadas ao slot candidato.
- **FR-003:** Fazer a automação aguardar uma revisão pendente por tempo limitado e sinalizar recusa, substituição ou prazo excedido sem marcar a entrega como publicada.
- **FR-004:** Versionar a configuração de produção e exigir o protocolo novo do receptor antes da promoção. A transição mantém o slot ativo até a instalação administrativa e a verificação da candidata.

## Requisitos não funcionais

- **NFR-001:** Usar o Docker rootless dedicado, a trava existente e o roteamento por revisão. Não ampliar os privilégios do receptor.
- **NFR-002:** Preservar os avisos e os arquivos de licença do build. Nenhum teste usa segredos de produção.

## Edge cases

Tratar arquivo ausente, resposta redirecionada, arquivo antigo com status 200, revisão substituída, interrupção entre troca e confirmação e retorno a slot legado ainda em drenagem.

## Hipóteses e dependências

O operador administrativo instala os arquivos do receptor e o Compose versionado na VPS. O domínio canônico e o manifesto público do roteador já existem.

## Critérios mensuráveis de sucesso

- **SC-001:** Testes rejeitam HTML legado e CSS ou licença ausente ainda que o restante da aplicação responda.
- **SC-002:** Testes demonstram publicação confirmada, reversão em falha pública e retomada após interrupção.
- **SC-003:** Testes do workflow demonstram espera limitada e resultados sem sucesso falso.
