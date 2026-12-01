---
id: 2026-12-01-engineering-quality-adopt-playbook
title: Adequar quality gates ao Engineering Playbook
summary: Medir cobertura dos workspaces e restringir scripts e versões recentes em instalações sem alterar o contrato de entrega.
slug: engineering-quality-adopt-playbook
strategy: sdd
domain: engineering
capability: quality
objective: adopt-playbook
status: validated
owners:
    - wezercarvalho
reviewers: []
aliases:
    - cobertura Vitest
    - quarentena Yarn
    - issue 194
code_paths:
    - .yarnrc.yml
    - package.json
    - yarn.lock
    - .github/workflows/pr-gate.yml
    - docs/development-context/quality/
related_specs:
    - 2026-11-16-engineering-ci-harden-pr-gates
supersedes: []
branch: chore/194-alinhar-quality-gates
constitution_version: 1.0.0
created_at: 2026-12-01
updated_at: 2026-12-01
---

# Adequar quality gates ao Engineering Playbook

## Resumo

Introduzir uma linha de base repetível de cobertura e reduzir a exposição das instalações a pacotes recentes e scripts implícitos. A transição para `validated` na main depende do Gate 3 efetivado pelo merge do mantenedor. A [issue #194](https://github.com/wezercarvalho/guess-my-move/issues/194) acompanha a adoção.

## Problema e objetivos

O CI já testa, compila e verifica contratos, mas não mede a proporção de código exercitado. O Yarn aceita versões recém-publicadas e executa scripts de instalação por padrão. O mantenedor precisa enxergar a cobertura e avaliar exceções de dependências com evidência.

## Fora de escopo

Mudanças nas regras de jogos, contratos, configuração administrativa, provedores externos e promoção do piloto. MAST aplica-se ao diagnóstico de falhas multiagente, ausente no fluxo de visão computacional local atual.

## Atores

- **Mantenedor:** define e aprova a evolução das verificações.
- **Contribuidor:** executa os comandos oficiais do monorepo.
- **CI:** verifica revisões propostas antes do merge.

## Histórias de usuário

### US-001 — Medir a cobertura (P1)

Como mantenedor, quero descobrir quais workspaces precisam de testes para alcançar a meta.

**Teste independente:** executar o comando oficial e inspecionar as métricas de cada workspace.

**Critério de aceitação:** dado um checkout com dependências instaladas, quando a cobertura for medida, então os seis workspaces geram resultados comparáveis sobre seu código de origem.

### US-002 — Restringir instalações (P1)

Como mantenedor, quero reduzir a execução implícita de código de terceiros na instalação.

**Teste independente:** instalar o lockfile imutável com a política ativa e executar os checks oficiais.

**Critério de aceitação:** dado o lockfile fixado, quando o CI instalar dependências, então continua funcional com quarentena de 24 horas para novas resoluções e scripts de terceiros desabilitados por padrão.

## Requisitos funcionais

- **FR-001:** Disponibilizar medição oficial de cobertura de statements, branches, funções e linhas nos seis workspaces.
- **FR-002:** Registrar a linha de base, a meta de 80%, a decisão de cobrança e as condições verificáveis para promoção do gate.
- **FR-003:** Configurar quarentena de 24 horas e desabilitar scripts de terceiros por padrão; liberar somente exceções comprovadas e registradas.
- **FR-004:** Preservar o check obrigatório, os escopos de PR e hook, os testes de contratos e o pipeline do piloto.

## Requisitos não funcionais

- **NFR-001:** Usar versões fixas, os runners atuais e dependências de cobertura apenas de desenvolvimento.
- **NFR-002:** Medir a revisão sem arquivos de mídia pessoal, credenciais ou serviços cobrados.

## Critérios mensuráveis de sucesso

- **SC-001:** Os seis workspaces têm linha de base de cobertura registrada.
- **SC-002:** Instalação imutável e gates aplicáveis passam com a política candidata.
- **SC-003:** O workflow conserva o check exigido pela branch e a revisão fica pronta para aceite do mantenedor.
