# Plano

## Constitution Check — pré-design

- Preservar contratos, privacidade e autoridade do mantenedor. A proposta atende apenas à governança de qualidade.

## Decisões técnicas

- Usar o provedor V8 correspondente à versão de Vitest já usada pelo monorepo. Medir cada workspace com a configuração de testes vigente e incluir arquivos de origem sem exercícios no denominador.
- Executar o comando oficial no job de código, com logs por workspace. Usar a política vigente de promoção antes de bloquear merges por percentual.
- Manter a auditoria de dependências, o nome do check obrigatório e os filtros atuais. Validar o caminho de instalação usado pelo PR e a infraestrutura de container com o runtime pinado.
- Reavaliar a pontuação do harness e documentar os controles reais que a inspeção estática não reconhece. Preservar testes de câmera real nas mudanças que afetam a visão computacional.

## Validação e recuperação

Confirmar instalação imutável, carga dos binários, relatórios por workspace, checks vigentes e etapa de auditoria. Reverter a mudança em PR se a instalação impedir builds ou se a coleta tornar o gate indisponível, com verificação da mesma revisão e comandos.

## Constitution Check — pós-design

- Preservar as permissões do workflow, o escopo do hook e a política de promoção do piloto.
- Vínculo entre requisitos, tarefas e evidências do candidato.
