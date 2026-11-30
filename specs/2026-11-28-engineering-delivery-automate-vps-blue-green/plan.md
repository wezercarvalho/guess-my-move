# Plano — Deploy blue-green na VPS

## Constitution Check pré-design

- PASS. A intenção aprovada está na spec. A autorização antecipada está registrada na clarificação. Mudanças materiais, uso de credenciais e operações no piloto exigem decisão antes de execução.
- PASS. Os incrementos são test-first e rastreáveis. A fronteira da carta, a política de publicação e a transitoriedade da câmera continuam aplicáveis.

## Evidência e decisões

- O NestJS escuta no loopback. A receita piloto usa Nginx e NestJS compartilhando a rede do frontend no Compose e Traefik na borda. Reutilizar o arranjo e verificar a configuração real antes de encostar no piloto.
- O frontend e a API de saúde do piloto responderam via HTTPS. A receita histórica é referenciada no registro da homologação e pode ser importada quando a estação local ou o host real estiver disponível. O SSH do host real não está configurado nesta sessão.
- Os dois clientes usam o transporte WebSocket do Socket.IO. O código da sala hoje é enviado em eventos posteriores à abertura do socket. O código precisa estar disponível para a seleção de destino antes do upgrade nos clientes compatíveis.
- O endpoint protegido informa as salas de Bolinhas e Arranha-Teia e o total de rodadas de Cartas recuperáveis. O operador usa ambos os contadores na drenagem e exige que os dois estejam presentes. A disponibilidade do endpoint e a ausência de salas devem ser confirmadas antes de retirar cada slot.

## Desenho por incremento

1. Versionar builds das duas imagens do mesmo SHA, com metadados de revisão e verificação após CI na revisão principal. Começar em modo isolado. Separar a transferência da geração de artefatos e manter imagens fora de registries públicos.
2. Usar um estado de publicação compartilhado com substituição atômica, mantido pelo operador de deploy e lido pelo roteamento e pelos slots. O backend lê o estado no caminho de criação e libera novas salas apenas no slot ativo. Se o estado não puder ser lido em modo de deploy, bloquear criação. Entrar, reconectar, jogar e medir salas não dependem dessa autorização.
3. Por trás do Traefik, usar um ponto estável para seleção de slots e de revisão. A negociação de Socket.IO deve permitir buscar, por jogo e código, qual slot detém uma sala antes de abrir o transporte. Particionar o primeiro caractere dos códigos por slot, conservando o comprimento e o alfabeto. O cliente envia só o slot no handshake. O código e o token de reconexão seguem exclusivamente nos eventos. O servidor protege a admissão e o roteador rejeita destinos ambíguos ou indisponíveis.
4. Servir recursos versionados enquanto houver clientes que dependam deles. Verificar manifesto de revisão sem cache ao voltar ao lobby e antes de criar sala. Uma aba em partida conserva seu transporte e arquivos. Uma chave de recarga usada uma vez por revisão impede a repetição mesmo com cache incorreto.
5. Serializar no host com trava, verificar candidata privadamente, publicar estado quando os testes passam e manter o slot anterior. Usar a métrica de salas do slot para drenagem. A reversão troca o destino de criações para o slot anterior disponível mantendo as salas em seu processo de origem. Retenção de imagens permite recuperação posterior sem recuperação de memória.
6. Aplicar identidade de deploy dedicada, verificação de host e comando de escopo restrito sem docker.sock disponível ao cliente de entrega. Validar estados intermediários, observabilidade, capacidade com carga e a política de exposição do piloto em sessão conjunta.
7. A borda anexa ao início bem-sucedido de Cartas o identificador da revisão que respondeu. O cliente reapresenta essa revisão nos comandos daquela rodada. Reutilizar a mesma barreira de admissão dos slots em Cartas e manter as rodadas terminais contadas até expirar. O token preserva seu papel de autenticação no backend.

## Primeira instalação e riscos

- A revisão atual não fornece seleção antecipada por código para clientes já abertos. O mantenedor aprovou a instalação integral inicial com o piloto sem salas. Verificar essa condição antes da instalação e só habilitar a automação depois do teste conjunto. A drenagem passa a valer nas trocas seguintes.
- Comparar o limite agregado de CPU e memória durante a sobreposição e confirmar margem com a VPS real. Congestionamento, falha de supervisão e sinais de capacidade incompletos mantêm a publicação em espera.
- Preservar as opções do piloto e seus avisos. A issue de revisão de licenças continua aplicável a ampliação de distribuição.

## Constitution Check pós-design

- PASS. A solução mantém salas em seus processos e preserva estado de compatibilidade sem transmissão de segredos por URL.
- PASS. Testes isolados e aceite final foram distinguidos. A migração inicial deve preservar as condições autorizadas na clarificação. A operação em produção depende do aceite final.
- PASS. A sequência de testes e evidências cobre a spec. Nenhuma exceção test-first para código.

## Migração para o Docker padrão

- FR-010 e SC-006. Instalar um receptor administrado pelo host. A conta SSH tem uma única entrada privilegiada sem argumentos e o receptor admite somente as três operações do piloto sobre um SHA. O arquivo recebido fica em área privada com tamanho e prazo finitos. A importação exige atestação da revisão na `main` e a promoção verifica os IDs resultantes. O Compose é fixo e mantém os limites e as restrições dos slots.
- FR-011. A revisão que entende a pausa de admissões entra primeiro pelo fluxo atual. Subir a implantação candidata no Docker padrão com admissões pausadas. Enquanto o roteador anterior atende, pausar novas criações e aguardar as métricas protegidas zerarem. Reaproveitar a entrada privada do Traefik na troca e validar HTTPS, arquivos e saúde antes de reabrir admissões.
