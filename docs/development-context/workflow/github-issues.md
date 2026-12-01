# Padrão de issues e PRs: INVEST e critérios de aceite BDD

Este guia define como registrar trabalho acionável no GitHub. O núcleo obrigatório é **Contexto → Objetivo → Escopo → Aceite**. INVEST filtra a qualidade da issue; BDD ajuda a descrever comportamentos observáveis quando apropriado. A issue não substitui a spec nem duplica o ciclo SDD.

## Título e corpo

Use o título do GitHub para um resultado específico, com verbo e objeto ("Capturar frames ordenados da webcam", "Bloquear vazamento da carta ao adivinhador"). Não repita o título no corpo nem coloque tipo, prioridade ou status nele.

O [template](../../../.github/ISSUE_TEMPLATE/work-item.md) serve a feature, bug, dívida técnica, refactor e investigação. Preencha as quatro seções obrigatórias:

| Seção                         | Conteúdo esperado                                                                |
| ----------------------------- | -------------------------------------------------------------------------------- |
| Contexto / Problema           | Situação atual, evidência e consequência. Diferencie fato observado de hipótese. |
| Objetivo / Resultado esperado | Resultado que torna a issue concluída.                                           |
| Escopo                        | Limites concretos e itens incluídos.                                             |
| Critérios de aceite           | Condições independentes, observáveis e verificáveis.                             |

Acrescente **Dependências / Riscos**, **Referências**, **Decisões pendentes** ou **Tarefas técnicas** somente quando houver informação útil. Remova seções vazias, instruções do template e placeholders. Em bugs, registre reprodução, comportamento atual e esperado. Investigações formulam a pergunta, a evidência a coletar e a decisão entregue. Refactors indicam o comportamento preservado e a prova de não regressão.

## INVEST como filtro

| Princípio   | Pergunta de revisão                                                              |
| ----------- | -------------------------------------------------------------------------------- |
| Independent | O resultado pode ser revisado como unidade? Dependências reais estão explícitas? |
| Negotiable  | A intenção está clara sem fixar uma solução não decidida?                        |
| Valuable    | O benefício para produto, operação, segurança ou manutenção está explicado?      |
| Estimable   | Há contexto suficiente para estimar? Se não, é uma investigação delimitada?      |
| Small       | Cabe em um incremento revisável?                                                 |
| Testable    | Os critérios permitem demonstrar a conclusão sem termos vagos?                   |

Para iniciativas maiores, use uma issue pai com resultados filhos próprios. Não transforme cada tarefa técnica da spec em outra issue por padrão.

## BDD para aceitação

Use **Dado / Quando / Então** quando o aceite depender de comportamento sob uma condição, na linguagem do domínio e sem exigir Gherkin executável:

- **Dado** que a câmera foi negada, **quando** o jogador iniciar a rodada, **então** nenhuma requisição ao modelo é feita e a interface explica como reabilitar a permissão.

Para investigação, documentação ou medição, prefira critérios diretos ("Registrar acertos, falsos positivos e latência mediana por cenário"). Não force BDD em entregas que não descrevem uma interação.

## Metadados fora do corpo

Use o status nativo da própria issue para acompanhar a entrega. As labels registram tipo, área, prioridade e estratégia.

| Metadado   | Convenção de labels                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tipo       | `type:feature`, `type:bug`, `type:technical-debt`, `type:refactor`, `type:investigation`                                                         |
| Área       | `area:vision`, `area:game-engine`, `area:referee`, `area:frontend`, `area:backend`, `area:privacy`, `area:cost`, `area:docs`, `area:engineering` |
| Prioridade | `priority:p0` (comprova viabilidade), `priority:p1` (torna jogável), `priority:p2` (evolução orientada por resultados)                           |
| Estratégia | `strategy:sdd` quando aplicável pelo [roteador](../../development-strategies/README.md)                                                          |

A prioridade acompanha o backlog do [`PROJECT_SPEC.md`](../../product/PROJECT_SPEC.md) (P0/P1/P2). Uma issue tem um tipo, uma prioridade quando decidida e uma área principal. Não crie todas as labels antecipadamente nem renomeie labels alheias. A label `strategy:sdd` não autoriza implementação.

## Fluxo de trabalho

**Backlog → Todo → In progress → In review → Done.**

| Status      | Condição                                                                                                                    |
| ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| Backlog     | Problema registrado, sujeito a confirmação, prioridade ou divisão.                                                          |
| Todo        | Contexto, objetivo, limites e aceite claros. Dependências e riscos conhecidos. Os gates SDD seguem o processo de aprovação. |
| In progress | Trabalho iniciado com responsável identificável e branch ou spec vinculada.                                                 |
| In review   | Resultado e evidências disponíveis para revisão, com limitações explícitas.                                                 |
| Done        | Aceite comprovado e revisão concluída. Para código, requer integração à `main`.                                             |

Issues novas começam em `Backlog`. Confira o status persistido após criar ou atualizar uma issue. Um bloqueio mantém o estágio real e registra a dependência. Use `Not planned` para trabalho que não seguirá e `Duplicate` com vínculo à issue original.

Atribuição, vínculos de PR e fechamento podem atualizar o status no GitHub. Confira o resultado após a transição. Registre decisões de aceite e aprovações SDD nas evidências da entrega. Use `is:issue is:open status:Todo` para o trabalho pronto e `is:issue is:open no:status` para identificar issues antigas que ainda precisam de reconciliação.

## Branches e PRs

- Use branches de curta duração no formato `<tipo>/<issue>-<tema>`, por exemplo, `docs/192-adotar-status-nativos`. Reaproveite o branch existente da iniciativa; não crie branches paralelos sem necessidade.
- Depois do commit inicial de bootstrap, não faça push direto na `main`: abra PR.
- Commits seguem Conventional Commits em português (`docs(specs): …`, `feat(capture): …`), pequenos e rastreáveis.

### Responsável pelas PRs

Ao criar ou atualizar uma PR cuja entrega seja de responsabilidade do maintainer, atribua **`@wezercarvalho`** em **Assignees** e confirme no GitHub que a atribuição persistiu. Preserve outros responsáveis. Assignees identifica quem acompanha a entrega; Reviewers e autorização de merge têm significados próprios.

### Aceite SDD na mesma PR

Por decisão do maintainer em 2026-11-16, o fluxo padrão consolida implementação, tarefas, evidências e registro do Gate 3 na mesma PR. O merge na `main` pelo maintainer é o ato de aprovação final quando a PR apresenta os resultados e os riscos residuais. Prepare a spec e o registro de aceite condicionados a esse merge; não abra outra PR apenas para formalizar o Gate 3. Se necessário, atualize as evidências na branch da PR e aguarde os checks do novo head antes do merge. Não inferir aceite de PR não integrada, merge intermediário, execução verde isolada ou aprovação feita pelo agente.

### Fechamento de issues

Declare na descrição da PR se ela conclui a issue ou entrega só uma parte. Nome do branch, título e menção à issue não bastam.

| Situação                                                   | Vínculo na descrição                | Resultado                            |
| ---------------------------------------------------------- | ----------------------------------- | ------------------------------------ |
| A PR conclui todos os critérios de aceite                  | `Closes #123`                       | A issue fecha ao integrar na `main`. |
| A PR entrega parte ou há trabalho obrigatório após o merge | `Refs #123` + pendências explícitas | A issue permanece aberta.            |

Quando usar `Refs`, registre quais critérios ainda impedem o encerramento, quem acompanha e onde as evidências serão publicadas. `Closes` configura o efeito de um merge futuro e não autoriza o agente a executá-lo. Criar ou atribuir uma PR não autoriza merge. Após o merge, confirme a integração e o aceite antes de encerrar a issue e sincronizar o status.

## Reconciliação após merge e PRs encadeadas

Palavras como `Closes` só produzem o vínculo automático quando a PR aponta para a branch padrão. Uma PR mesclada numa branch intermediária pode entregar código posteriormente à `main` sem encerrar suas issues. Não use o estado `merged` dessa PR isoladamente como prova de integração final.

Após o merge feito pelo maintainer:

1. Confirme a branch padrão, o destino real das PRs e a presença do commit/conteúdo na `main`. Para merges com squash/rebase, compare conteúdo e não dependa só de ancestralidade.
2. Confira os critérios de cada issue, a revisão do maintainer, os gates finais e as limitações. Separe novos bugs e trabalho futuro; mantenha issues parciais abertas com responsável e evidência faltante.
3. Quando uma PR intermediária usa `Closes`, redirecione a PR ainda aberta para `main` antes da integração final, se esse for o fluxo escolhido, ou transfira os vínculos de fechamento para a PR que efetivamente chega à branch padrão. Depois confirme o resultado no GitHub.
4. Se a entrega já chegou à `main` e o fechamento não ocorreu, registre um comentário com PRs, commit integrado e aceite conferido; encerre manualmente as issues com aceite comprovado e confirme o status nativo `Done`. Preserve metadados alheios. Não acrescente palavras de fechamento retroativamente esperando que um evento de merge seja reexecutado.
5. Confirme o Gate 3 na própria PR de implementação. Quando a PR declarar o aceite por merge, a integração na `main` pelo maintainer, após os checks aplicáveis, efetiva a aprovação dos resultados e riscos não bloqueadores explicitados. Confira a autoria, data e commit do merge no GitHub. Se faltar evidência, declaração de aceite ou decisão sobre risco bloqueador, não considere a spec validada.
6. Confirme por leitura no GitHub os estados finais de PRs e issues. Não encerre iniciativas em standby, de prazo futuro ou sem aceite completo.

Este checklist é compartilhado por humanos e agentes por meio de `AGENTS.md`; uma skill que apenas copie as mesmas regras não é necessária. Automação futura de reconciliação deve ser idempotente, distinguir entrega de aceite e nunca aprovar gates em nome do maintainer.

## Relação com o SDD e validação

Selecione a estratégia no [roteador](../../development-strategies/README.md). Para SDD, a spec é a fonte do comportamento e a issue registra demanda e acompanhamento. Valide com os [scripts oficiais](../quality/quality-gates.md) e registre resultados e limitações reais.

## Fontes

- [Status nativos de issues — GitHub](https://docs.github.com/en/issues/tracking-your-work-with-issues/learning-about-issues/about-issue-statuses)
- [INVEST — Agile Alliance](https://agilealliance.org/glossary/invest/)
- [Referência Gherkin — Cucumber](https://cucumber.io/docs/gherkin/reference/)
- [Templates de issues — GitHub](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/configuring-issue-templates-for-your-repository)
- [Vínculo entre PR e issue — GitHub](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue)

## Registro mínimo de aceite pendente

Excepcionalmente, quando o código já foi integrado sem a declaração de aceite por merge ou com critérios pendentes, registrar na própria validation.md: situação comprovada, motivo da pendência, responsável nominal, data de conferência, commit integrado, escopo e riscos a decidir. Estado e veredito ficam pendentes até a decisão humana; não usar comentário de um agente como assinatura do maintainer. Esse registro resolve a rastreabilidade mesmo quando o aceite é deliberadamente posterior ao merge.
