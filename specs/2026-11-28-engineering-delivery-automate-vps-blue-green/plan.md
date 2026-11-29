# Plano — Deploy blue-green na VPS

## Constitution Check pré-design

- PASS. A intenção aprovada está na spec. A autorização antecipada está registrada na clarificação. Mudanças materiais, uso de credenciais e operações no piloto exigem decisão antes de execução.
- PASS. Os incrementos são test-first e rastreáveis. A fronteira da carta, a política de publicação e a transitoriedade da câmera continuam aplicáveis.

## Evidência e decisões

- O NestJS escuta no loopback. A receita piloto usa Nginx e NestJS compartilhando a rede do frontend no Compose e Traefik na borda. Reutilizar o arranjo e verificar a configuração real antes de encostar no piloto.
- O frontend e a API de saúde do piloto responderam via HTTPS. A receita histórica é referenciada no registro da homologação e pode ser importada quando a estação local ou o host real estiver disponível. O SSH do host real não está configurado nesta sessão.
- Os dois clientes usam o transporte WebSocket do Socket.IO. O código da sala hoje é enviado em eventos posteriores à abertura do socket. O código precisa estar disponível para a seleção de destino antes do upgrade nos clientes compatíveis.
- Os dois serviços registram a contagem no `RoomBudget`. O endpoint protegido de métricas já agrega os dois jogos. Reutilizá-lo para medir drenagem. A disponibilidade do endpoint e a ausência de salas devem ser confirmadas antes de retirar cada slot.

## Desenho por incremento

1. Versionar builds das duas imagens do mesmo SHA, com metadados de revisão e verificação após CI na revisão principal. Começar em modo isolado. Separar a transferência da geração de artefatos e manter imagens fora de registries públicos.
2. Usar um estado de publicação compartilhado com substituição atômica, mantido pelo operador de deploy e lido pelo roteamento e pelos slots. O backend lê o estado no caminho de criação e libera novas salas apenas no slot ativo. Se o estado não puder ser lido em modo de deploy, bloquear criação. Entrar, reconectar, jogar e medir salas não dependem dessa autorização.
3. Por trás do Traefik, usar um ponto estável para seleção de slots e de revisão. A negociação de Socket.IO deve permitir buscar, por jogo e código, qual slot detém uma sala antes de abrir o transporte. Usar consultas internas autenticadas e manter tokens de reconexão nos eventos Socket.IO. Uma resposta ambígua ou incompleta não deve escolher outro slot. Validar a estratégia de códigos concorrentes entre slots antes de fechar o contrato.
4. Servir recursos versionados enquanto houver clientes que dependam deles. Verificar manifesto de revisão sem cache ao voltar ao lobby e antes de criar sala. Uma aba em partida conserva seu transporte e arquivos. Uma chave de recarga usada uma vez por revisão impede a repetição mesmo com cache incorreto.
5. Serializar no host com trava, verificar candidata privadamente, publicar estado quando os testes passam e manter o slot anterior. Usar a métrica de salas do slot para drenagem. A reversão troca o destino de criações para o slot anterior disponível mantendo as salas em seu processo de origem. Retenção de imagens permite recuperação posterior sem recuperação de memória.
6. Aplicar identidade de deploy dedicada, verificação de host e comando de escopo restrito sem docker.sock disponível ao cliente de entrega. Validar estados intermediários, observabilidade, capacidade com carga e a política de exposição do piloto em sessão conjunta.

## Primeira instalação e riscos

- A revisão atual não fornece seleção antecipada por código para clientes já abertos. Antes de habilitar publicação automática, é necessário acordar e demonstrar um passo de compatibilidade com o piloto legado. Uma implantação inicial em período sem salas é uma opção para introduzir clientes compatíveis, condicionada à aprovação do mantenedor. Nenhuma intervenção no piloto é necessária para implementar e testar os incrementos isolados.
- Comparar o limite agregado de CPU e memória durante a sobreposição e confirmar margem com a VPS real. Congestionamento, falha de supervisão e sinais de capacidade incompletos mantêm a publicação em espera.
- Preservar as opções do piloto e seus avisos. A issue de revisão de licenças continua aplicável a ampliação de distribuição.

## Constitution Check pós-design

- PASS. A solução mantém salas em seus processos e preserva estado de compatibilidade sem transmissão de segredos por URL.
- PASS. Testes isolados e aceite final foram distinguidos. Ajustes do contrato de primeira migração e da operação de produção dependem de decisão antes de habilitar.
- PASS. A sequência de testes e evidências cobre a spec. Nenhuma exceção test-first para código.
