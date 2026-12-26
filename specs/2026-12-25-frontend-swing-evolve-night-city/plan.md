# Plano — Aproximar o Detalhado da Teia Urbana da capa do jogo

## Resumo técnico

Substituir a cena do Detalhado por uma cidade gerada pelo próprio app a partir do mesmo mapa: fachadas em relevo com interior desenhado no material, terraços ocupados, vias molhadas com trânsito, céu em camadas, horizonte e teia trançada. A cena usa poucos lotes grandes, sem luz nem sombra em tempo real, e uma guarda reduz a resolução quando os quadros ficam longos. O seletor, o renderizador compartilhado e a troca atômica da Hora azul permanecem.

## Contexto técnico

- **Linguagem/runtime:** TypeScript 7, React 19 e Vite no workspace web
- **Framework/dependências:** Three.js 0.186.0 e WebGL 2, já empacotados. Nenhuma dependência nova
- **Dados/persistência:** JSON versionado de Midtown. A preferência de visual continua local ao navegador
- **Integrações:** `useSwingGame` conecta tela, controlador e renderizador. O Viajante e o Cooperativo usam a mesma cena
- **Testes:** Vitest em jsdom, smoke de preparação em Chromium e capturas com `benchmark:swing-visual`
- **Plataforma:** navegador desktop, junto da detecção de mãos e rosto
- **Restrições:** 1 MiB exclusivo do Detalhado, um único módulo sob demanda e nenhuma GPU física no ambiente de desenvolvimento

## Constitution Check — pré-design

| Princípio                                         | Resultado | Evidência                                                                                                       |
| ------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------- |
| I. Especificação antes do código                  | PASS      | A direção foi autorizada antes da implementação. O texto desta spec foi escrito durante o trabalho e vai na PR. |
| II e III. Fonte única e rastreabilidade           | PASS      | Cada requisito aponta para design, tarefa e evidência. A revisão da Hora azul está ligada nos dois sentidos.    |
| IV. Entregas independentes e testáveis            | PASS      | Geometria, vias, teia e guarda de quadros são módulos separados, cada um com seus testes.                       |
| V. Evidência antes de conclusão                   | PASS      | Capturas dos mesmos pontos de vista e contagem de desenho. O que depende de GPU física fica declarado.          |
| VI. Segurança e privacidade                       | PASS      | Nenhuma alteração na câmera, na rede ou nos dados. Todos os recursos são gerados pelo app.                      |
| VII e VIII. Contexto mínimo e operação reversível | PASS      | A mudança fica na camada visual. O Clássico continua o padrão e serve de retorno.                               |

## Pesquisa e decisões

| Decisão                                        | Razão                                                                                            | Alternativas                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| Interior das janelas desenhado no material     | Dá profundidade a milhares de janelas sem geometria nem textura por prédio                       | Modelar salas; aplicar fotos de fachada                             |
| Colunas e vigas como geometria leve            | O relevo é o que mais aproxima os prédios baixos da capa e reage à perspectiva durante o balanço | Somente linhas pintadas, que pareciam papel de parede               |
| Trânsito calculado na placa de vídeo           | Os veículos se movem sem trabalho por quadro no processador, que já atende à detecção            | Atualizar cada veículo no JavaScript                                |
| Luz de poste e uplight no material             | Custo fixo por pixel e nenhuma luz dinâmica                                                      | Luzes do Three.js; brilho por pós-processamento                     |
| Redução de nitidez guiada pelo tempo de quadro | Protege aparelhos fracos sem perguntar nada ao jogador e volta atrás quando não ajuda            | Detectar o modelo do aparelho; oferecer níveis de qualidade manuais |
| Sem passagem prévia de profundidade            | A comparação alternada na mesma página não mostrou ganho consistente                             | Manter a passagem extra, que dobraria os vértices                   |

## Estrutura afetada

- `apps/web/src/swing/nightCity/`: módulos novos de céu, atmosfera, fachadas, terraços, vias, trânsito, vida de rua, horizonte, teia e guarda de quadros.
- `apps/web/src/swing/blueHourDetail.ts`: ponto único de entrada do Detalhado, que monta esses módulos.
- `apps/web/src/swing/cityRenderer.ts` e `swingVisual.ts`: relógio compartilhado, preparação em segundo plano e resolução da cena.
- `apps/web/src/swing/cityGeometry.ts`: exporta o cálculo de orientação do contorno, já existente.
- `apps/web/scripts/benchmark-swing-visual.mjs`: registra chamadas de desenho e triângulos por captura.

## Design

### Fluxo

O renderizador importa o módulo do Detalhado ao ser pedido, cria a cena a partir da cidade carregada e pede ao Three.js que compile os materiais em segundo plano. O visual atual segue na tela até a compilação terminar. Depois, os recursos são trocados de uma vez. Pedidos antigos são descartados e liberam o que criaram.

### Interfaces e contratos

Nenhum contrato de rede, física ou controle muda. O módulo visual recebe a cidade e o relógio e devolve objetos de cena, atualização da teia e liberação de recursos.

### Dados e consistência

A aparência de cada prédio vem de uma semente fixa do seu índice. A mesma cidade gera sempre os mesmos bytes, nos dois jogadores. Colunas e vigas avançam até 0,9 m, menos que os 1,7 m que o corpo do jogador guarda da parede, e ficam fora da colisão.

### Segurança, privacidade e compliance

A câmera continua local. A atribuição do OpenStreetMap permanece visível. Nenhuma imagem externa é usada.

### Observabilidade e operação

As capturas do benchmark registram resolução, chamadas de desenho e triângulos, contados nas próprias chamadas do WebGL. O renderizador lê a lista de programas do Three.js somente ao preparar os materiais, para esperar apenas os novos e detectar um shader recusado.

## Mapeamento de requisitos

| Requisito | Abordagem                                                                  | Evidência planejada                                       |
| --------- | -------------------------------------------------------------------------- | --------------------------------------------------------- |
| FR-001    | Céu em camadas, névoa na cor do poente e anel de prédios distantes         | Capturas da avenida e do horizonte                        |
| FR-002    | Quatro famílias de fachada, relevo e interior no material                  | Testes da geometria e capturas de perto                   |
| FR-003    | Disposição de terraços com folga do contorno                               | Teste de permanência no contorno e captura de cima        |
| FR-004    | Rede de vias extraída do mapa, material molhado, trânsito e árvores        | Testes de posição e quantidade e capturas da rua          |
| FR-005    | Corda trançada com estados derivados da simulação                          | Testes dos estados e capturas da teia                     |
| FR-006    | Relógio único, parado com movimento reduzido                               | Teste do relógio com a preferência do sistema             |
| FR-007    | Mesmo mundo, câmera e geometria do Clássico                                | Testes do renderizador e captura do Clássico              |
| FR-008    | Guarda por janelas de quadros, com retorno sem ganho e retomada após folga | Testes com sequências de quadros simuladas                |
| FR-009    | Compilação em segundo plano e troca atômica                                | Testes de corrida, falha e descarte e smoke de preparação |
| NFR-001   | Protocolo da Hora azul                                                     | Medição em GPU física, acompanhada na #221                |
| NFR-002   | Módulo único sob demanda                                                   | Bytes do pacote e contagem de requisições no smoke        |
| NFR-003   | Contagem por captura                                                       | Resultado do benchmark                                    |
| NFR-004   | Geração no próprio app                                                     | Revisão dos arquivos e das requisições                    |

## Estratégia test-first

As regras verificáveis têm teste próprio: contorno, quantidade, determinismo, estados da teia, guarda de quadros, preparação e descarte. A aparência é avaliada por captura dos mesmos pontos de vista, lado a lado com a capa. Na convergência, rodar `yarn check:all`, `yarn test:coverage`, `yarn sdd:check` e `yarn docs:format:check`, mais o smoke de preparação.

## Riscos, rollout e rollback

| Risco                                           | Mitigação                                                        | Contingência                                                      |
| ----------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------- |
| Custo por quadro alto em placas de vídeo fracas | Lotes grandes, sem luz dinâmica, e redução automática de nitidez | Escolher o Clássico, que segue o padrão; reduzir relevo e árvores |
| Travada na primeira ativação                    | Compilação em segundo plano                                      | Manter o visual atual e permitir nova tentativa                   |
| Relevo confundir a mira                         | Saliência menor que a folga do corpo do jogador                  | Reduzir a saliência, sem tocar na colisão                         |
| Regressão após publicação                       | Clássico intacto e smoke de preparação                           | Reverter a PR                                                     |

## Constitution Check — pós-design

| Princípio                              | Resultado | Evidência                                                                                  |
| -------------------------------------- | --------- | ------------------------------------------------------------------------------------------ |
| I a III. Gate, fonte e rastreabilidade | PASS      | [Spec](spec.md), [tarefas](tasks.md) e mapeamento cobrem os mesmos requisitos.             |
| IV e V. Testes e evidência             | PASS      | Cada módulo tem testes, e a [validação](validation.md) separa o medido do que falta medir. |
| VI a VIII. Privacidade e operação      | PASS      | Sem dados novos, sem infraestrutura e com retorno imediato pelo Clássico.                  |

## Complexidade e desvios

| Desvio                                                 | Necessidade                                                               | Alternativa simples rejeitada                      | Aprovação                        |
| ------------------------------------------------------ | ------------------------------------------------------------------------- | -------------------------------------------------- | -------------------------------- |
| Spec, plano e tarefas escritos durante a implementação | A autorização pediu a evolução direta, com avaliação pelo resultado na PR | Parar o trabalho para três aprovações de documento | Submetida ao mantenedor nesta PR |
