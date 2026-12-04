# Plano do visual Hora azul em Midtown

## Resumo técnico

Renderizar a Hora azul em todo o mapa atual de Midtown com Three.js e o mesmo mundo do Clássico. A troca altera recursos da cena existente e preserva a câmera, os detectores, o estado físico e a conexão. Fachadas, janelas, céu e solo recebem um tratamento comum em toda a cidade. A distância reduz somente a complexidade dos detalhes adicionais.

## Contexto técnico

- **Runtime** TypeScript 7, Node 26, React e Vite no workspace web. Three.js 0.186.0 e WebGL 2 já empacotados.
- **Dados** JSON versionado de Midtown. A escolha do visual é local ao navegador e específica da Teia Urbana. O Clássico é o padrão.
- **Integração** Viajante e Cooperativo entram pelo mesmo `SwingScreen`. `useSwingGame` conecta tela, controlador e fábrica do renderizador.
- **Testes** Vitest 5.0.5, scripts de testes Swing no workspace web, smoke de preparação em Chromium e `yarn check:all`.
- **Recursos** geração procedural e imagens servidas pelo próprio app quando necessárias. Manter atribuição da cidade. A câmera opera localmente, e a comparação de desempenho coleta números de quadro e rede.

## Constitution Check — pré-design

| Princípio                              | Resultado | Evidência                                                                                                     |
| -------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------- |
| I. Intenção                            | PASS      | Gate 1 registrado para a cobertura integral. O início da implementação depende do Gate 2.                     |
| II e III. Fonte e rastreabilidade      | PASS      | Cada requisito em spec.md aponta para abordagem, tarefa e evidência.                                          |
| IV a VI. Testes, medidas e privacidade | PASS      | Testes primeiro, comparação pareada, confirmação em GPU real quando disponível e coleta sem frames da webcam. |
| VII e VIII. Contexto e operação        | PASS      | Pesquisa baseada no código atual e publicação pelo fluxo estabelecido após a revisão.                         |

## Pesquisa e decisões

A [pesquisa](research.md) compara abordagens procedurais, modelagem pontual e migração de engine, com base no renderizador e nas estruturas atuais.

## Estrutura afetada

- `apps/web/src/swing/SwingScreen.tsx`, `useSwingGame.ts` e `swingController.ts` para seleção, preferência e estado de carregamento.
- `apps/web/src/swing/cityRenderer.ts` e módulos gráficos em `apps/web/src/swing/` para composição de visual, materiais da cidade e feedback da teia.
- `apps/web/scripts/` para percurso reproduzível, medição e smoke.
- `docs/games.md` e esta spec para documentação e evidência.

## Design

### Seleção e ciclo de vida

A fábrica continua criando um renderizador por campo. O controlador recebe a solicitação de aparência sem refazer o mundo. O renderizador mantém câmera, projeção, geometria, canvas e elementos cooperativos compartilhados. A aparência define parâmetros de céu e névoa, materiais de fachada e solo e elementos decorativos. A aplicação troca em conjunto os recursos preparados, com o visual atual disponível enquanto o novo carrega.

Usar importação sob demanda para o módulo do Detalhado. Identificar a solicitação mais recente para que uma resposta anterior não sobrescreva um pedido novo. Descartar recursos de uma solicitação obsoleta de modo seguro. Reutilizar os recursos carregados quando a pessoa alternar durante a mesma sessão e liberar recursos da sessão ao desmontar. Gravar a preferência apenas após aplicar com sucesso. Em falha, exibir estado compreensível, voltar ao Clássico e oferecer nova tentativa. Armazenamento indisponível mantém a escolha durante a sessão.

### Cidade completa

Partir das malhas agrupadas de paredes e telhados e das vias existentes. Usar famílias de fachada de pedra e vidro com janelas quentes distribuídas de forma determinística e texturas compartilhadas. Dar ao solo e às fachadas uma paleta coordenada com o céu azul e a névoa. A aparência base chega a todos os prédios e ruas desde a primeira ativação. Simplificar elementos decorativos com distância ou tamanho projetado e reutilizar instâncias quando houver repetição. Manter poucas árvores e carros estacionados em áreas que os comportem. Usar somente geometria decorativa nessas peças.

Começar com mipmaps, materiais agrupados, limites de alcance dos detalhes adicionais e iluminação de material. Acrescentar um nível mais elaborado de detalhe somente onde a medição e a leitura justificarem. A variante distante preserva o perfil e a aparência Hora azul. Sem reconstrução individual do mapa, luz por janela ou tráfego animado. Se um elemento marcante necessitar uma peça modelada, carregar o recurso do próprio app sob demanda e contabilizá-lo no orçamento.

### Feedback de movimento

Derivar a ancoragem do aparecimento de uma teia, o puxão do estado e comprimento da corda, a soltura do desaparecimento da teia e o contato da parede do agarre existente. No Detalhado, usar fio fino com realce breve na âncora, leitura distinta ao puxar e indicação de contato compatível com a mira. Projeção, cor dos jogadores e objetivos cooperativos seguem as referências atuais. O movimento e a inclinação de câmera continuam vindo da simulação existente.

### Protocolo de avaliação

1. Fixar um percurso curto a partir da posição inicial existente de Midtown. Registrar a sequência reproduzível de quadros de estado e comandos que cobre vista da avenida, ancoragem, balanço, puxão, soltura e aproximação e subida de fachada. Fixar os mesmos marcos de captura nos dois visuais.
2. Registrar travessia de referência com amostras perto dos extremos em X e Z e no centro da área jogável. Incluir pelo menos um ponto baixo e a linha do horizonte. Para a comparação de renderização, reproduzir a mesma sequência de estados, incluindo deslocamento pelas transições de detalhe. Confirmar separadamente em partida que o percurso principal continua jogável com teclado e gestos.
3. Em Chromium desktop com aceleração por hardware, tela de referência de 60 Hz e 1280 × 800 CSS, registrar navegador, GPU, DPR, resolução de renderização, dispositivo de câmera e detector. Coletar três execuções de cada visual nos dois percursos, alternando a ordem, com mesma câmera, controle, janela e duração. Usar 5 s de aquecimento antes de cada coleta, no mínimo 30 s no percurso curto e 60 s na travessia longa. Usar os tempos de quadro para calcular mediana, p95 e proporção acima de 33,3 ms. Fixar os marcos, guardar as amostras numéricas e medir o Clássico antes de implementar o Detalhado. Usar Chromium com WebGL por software para regressão funcional, registrando-o como tal.
4. Medir também primeira ativação a frio e retorno ao Detalhado na mesma sessão. Contabilizar JS, texturas e modelos exclusivos por bytes transferidos. Inspecionar requisições, número de geometrias e texturas e sequência de três trocas para procurar carregamentos repetidos ou crescimento acumulado.

| Indicador        | Limite proposto para o Gate 2                                                                                                                                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tempo por quadro | p95 do Detalhado até o maior valor entre 20 ms e 1,25 × o p95 do Clássico, em cada percurso. Usar a mediana dos p95 das três execuções de cada visual.                                       |
| Quadros longos   | A proporção acima de 33,3 ms no Detalhado pode aumentar até 5 pontos percentuais sobre a mediana das três execuções do Clássico, em cada percurso.                                           |
| Transferência    | Até 1 MiB exclusivo na primeira ativação e zero bytes exclusivos ao abrir Clássico sem preferência. Uma troca de volta para Detalhado na mesma sessão reaproveita os recursos já carregados. |

Esses números são critérios propostos, sem afirmar desempenho observado. Se a cena exceder o limite, ajustar densidade, distância e materiais e medir novamente antes de pedir aceite. A máquina com GPU e a linha de base ficam registradas na validação. A ausência desse ambiente impede comprovar o limite de desempenho e deve aparecer como pendência de aceite.

## Mapeamento de requisitos

| Requisito       | Abordagem                                               | Evidência planejada                                               |
| --------------- | ------------------------------------------------------- | ----------------------------------------------------------------- |
| FR-001 e FR-004 | Escolha local, ativação assíncrona, descarte e fallback | Testes de seleção, persistência, falha, corrida e requisições     |
| FR-002 e FR-005 | Atmosfera de todo o mapa e detalhes de proximidade      | Comparativos nos marcos e travessia pelos extremos                |
| FR-003          | Renderizador e sessão compartilhados                    | Teste de troca com corda ativa e smoke com dois clientes          |
| FR-006          | Feedback baseado no estado atual                        | Sequência visual de ancoragem, balanço, puxão, soltura e escalada |
| NFR-001         | Configuração e recursos de renderização independentes   | Revisão dos pontos de entrada e dos arquivos afetados             |
| NFR-002         | Protocolo pareado e limites do plano                    | Relatório por percurso, janela de quadros e bytes transferidos    |
| NFR-003         | Ativos locais e coleta sem imagem de câmera             | Atribuição, inspeção de rede e evidência sem frames da webcam     |

## Estratégia test-first

Cada issue começa pelo cenário que falha no estado atual. Implementar o mínimo, passar no teste direcionado, integrar pelo campo real, demonstrar seu aceite e refatorar com o teste verde. Para autoria da arte, substituir a comparação automatizada de aparência por revisão visual de quadros equivalentes. Testes verificam cobertura, seleção de recursos e preservação de estado.

Rodar os testes web afetados e `yarn workspace @guess-my-move/web smoke:swing-preparation`, incluindo dois clientes. Na convergência, rodar `yarn check:all`, `yarn sdd:check` e `yarn docs:format:check`, registrar veredito e limitações.

## Riscos, rollout e rollback

| Risco                                              | Mitigação                                                                        | Contingência                                                         |
| -------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Quedas de desempenho ao cruzar o mapa              | Material base agrupado, detalhes com alcance limitado e teste na travessia       | Reduzir as camadas mais caras e repetir as medições                  |
| Visual distante muda abruptamente                  | Preservar material base e testar transições durante o balanço                    | Simplificar a camada extra e preservar a Hora azul em toda distância |
| Falha de recurso, preferência ou troca concorrente | Aplicação atômica e proteção da solicitação mais recente                         | Manter Clássico no mesmo campo e permitir tentar de novo             |
| Regressão de sessão após publicação                | Clássico padrão e smoke em dois clientes antes e depois da publicação autorizada | Reverter para o slot anterior pelo runbook do piloto                 |

## Constitution Check — pós-design

| Princípio                        | Resultado | Evidência                                                                                                  |
| -------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------- |
| I a III. Gate, fonte e cobertura | PASS      | [Spec](spec.md), [tarefas](tasks.md) e mapeamento convergem para toda Midtown.                             |
| IV. Incrementos testáveis        | PASS      | Testes da seleção, da cobertura e do feedback antecedem as mudanças de cada incremento.                    |
| V e VI. Evidência e privacidade  | PASS      | Limites propostos, protocolo comparável, evidências sem webcam e condições de medição descritas.           |
| VII e VIII. Operação             | PASS      | Sem alterações de protocolo ou infraestrutura. Contingência do cliente e rollback de release documentados. |

Nenhum desvio constitucional solicitado.
