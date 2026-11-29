# Índice de contexto de desenvolvimento

Contexto técnico reutilizável, carregado sob demanda. Estratégias (como conduzir uma mudança) ficam em [`../development-strategies/`](../development-strategies/README.md); decisões de produto ficam em [`../product/PROJECT_SPEC.md`](../product/PROJECT_SPEC.md).

| Área        | Documento                                                                         | Quando consultar                                                               |
| ----------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Workflow    | [Padrão de issues e PRs](workflow/github-issues.md)                               | Registrar trabalho, abrir PR, fechar issue.                                    |
| Qualidade   | [Checks de qualidade](quality/quality-gates.md)                                   | Escolher e executar gates.                                                     |
| Segurança   | [Privacidade e segredos](security/privacy-and-secrets.md)                         | Câmera, frames, chaves de API, logs, retenção.                                 |
| Arquitetura | [Guia de arquitetura](architecture/architecture-guide.md)                         | Fronteiras entre componentes e contratos internos.                             |
| Entrega     | [Pipeline de CI](delivery/ci-pipeline.md)                                         | `pr-gate`, workflows, seleção por path e como adicionar um escopo.             |
| Operação    | [Desenvolvimento local](operations/local-development.md)                          | Hook de pré-push, scripts de governança, requisitos locais.                    |
| Segurança   | [Auditoria de dependências](security/dependency-audit.md)                         | Severidade, exceções e rotina quinzenal de `yarn security:dependencies`.       |
| Pesquisa    | [Seleção do modelo multimodal](../research/multimodal-model-selection.md)         | Só para a futura IA jogadora (o fluxo atual não usa LLM): provedor/modelo.     |
| Pesquisa    | [Mapas de cidades para o Arranha-Teia](../research/city-maps-for-arranha-teia.md) | Fontes de dados de prédios e renderização para levar cidades reais ao cenário. |

Regra: carregue apenas o que a mudança exige e confirme a realidade na configuração do repositório antes de confiar em exemplos documentais.

[Atualização do piloto na VPS](delivery/vps-pilot.md) descreve a instalação inicial, os testes isolados e a operação dos slots.

## Contratos de integração

[API HTTP, eventos Socket.IO e observabilidade](contracts/backend-api.md): documentos exportáveis, métricas protegidas e coleta externa opcional.

[Segurança do runtime Node](security/runtime-node.md): monitor de releases, atualização e responsabilidade.

[Prontidão para releases de Node e TypeScript](operations/toolchain-release-readiness.md): estado verificado, responsáveis e critérios de retomada das issues #52/#132.

[Entrega consolidada dos jogos — 2026-11-09](delivery/consolidated-games-2026-11-09.md): procedência, validação integrada, revisão e fechamento das PRs #105/#151–#154.

[Licenças e atribuições de terceiros](security/third-party-licenses.md): inventário, fontes, avisos e revisão antes de distribuir artefatos.
