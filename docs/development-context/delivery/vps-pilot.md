# Atualização do piloto na VPS

O `pr-gate` verifica as PRs. Após a integração na `main`, outro workflow verifica o commit integrado e constrói as duas imagens do mesmo SHA. Com a entrega desabilitada, o job de build roda sem Environment. Com `GMM_ENABLE_VPS_DEPLOY=true` nas variáveis do repositório, o job de entrega entra no Environment `main` e executa o mesmo build antes de transferir as imagens por SSH. A entrega só retorna sucesso após o receptor confirmar a publicação no HTTPS público.

## Desenvolvimento e evidências

- Execute `node --test deploy/*.test.mjs` para testar roteamento, rejeição de candidata, fila, drenagem e reversão.
- Com um checkout limpo, execute `bash deploy/build-images.sh "$(git rev-parse HEAD)"`. A receita usa um arquivo do commit, independentemente de arquivos locais e credenciais.
- Para o teste de dois slots, construa imagens para duas revisões compatíveis e a etapa Docker `build` da segunda revisão. Execute `bash deploy/test-two-slots.sh SHA_AZUL SHA_VERDE IMAGEM_DE_TESTE`. Os contêineres e a rede são descartáveis e as portas ficam internas. O script observa recursos com os dois slots no ar.
- A construção e a homologação usam o mesmo Dockerfile de Nginx e NestJS. A base de frontend é o [Nginx oficial estável 1.30.8-alpine](https://nginx.org/en/download.html), com o manifesto `linux/amd64` fixado por digest. O proxy de borda mantém o manifesto de release sem cache, conecta salas antigas ao mesmo slot e encaminha os arquivos da revisão anterior enquanto ela estiver registrada.

## Preparação da VPS e publicação inicial

O mantenedor confirmou que o piloto ainda não foi divulgado e está sem jogadores. Autorizou a primeira instalação integral com o piloto vazio e o legado preservado para reversão. Verifique as condições ao redor da troca e registre o intervalo observado. Uma janela histórica de inatividade não bloqueia novas admissões. Confirme a ausência de salas, a revisão e o Compose efetivamente implantados, o arquivo de avisos e a configuração do Traefik. Preserve o endereço canônico e a política existente de HTTPS, redirecionamento, atribuição e acesso. Compare a página de avisos, seus links e os headers públicos antes e depois. A revisão de distribuição continua na [issue #179](https://github.com/wezercarvalho/guess-my-move/issues/179).

Prepare uma conta exclusiva, um daemon Docker rootless exclusivo e a rede privada entre Traefik e o roteador. O daemon principal não participa da transferência. Configure uma porta privada para o roteador, visível ao Traefik, e mantenha os dois slots em loopback, como no Compose de homologação. Na configuração pública, use exclusivamente o endereço verificado do Traefik como origem confiável no roteador. Preserve a cadeia de encaminhamento até o Nginx e o NestJS e repita os testes de origem e limites. A rota do piloto deve ser o único arquivo do Traefik alterado.

Após conferir as políticas do piloto, prepare o ambiente do operador com o caminho absoluto `GMM_STATE_FILE` em um diretório dedicado, com nome de arquivo `state.json`, `GMM_ORIGIN`, `GMM_METRICS_TOKEN`, as portas de slot, o Compose validado para a VPS e os dois upstreams privados do roteador. Mantenha `receiver.env` e outros arquivos de configuração fora desse diretório. Monte o diretório do estado em modo somente leitura nos servidores para que a substituição atômica do arquivo seja observada. O roteador em si precisa somente da leitura do estado e de acesso HTTP aos slots. O operador executa `bootstrap` uma vez com uma revisão já carregada e conferida. O teste de fumaça privado deve passar antes de apontar o Traefik para o roteador.

## Entrega e operação

1. Instale uma chave dedicada com `restrict,command=…` apontando para o receptor no usuário do piloto. O receptor só aceita carga e promoção de uma revisão. Mantenha a receita do receptor e seu arquivo `receiver.env` sob controle do operador. Restrinja o Environment `main` à regra de branch `main`. Guarde `GMM_DEPLOY_HOST`, `GMM_DEPLOY_USER` e a porta opcional em variáveis desse Environment. Guarde `GMM_DEPLOY_KEY` e `GMM_DEPLOY_KNOWN_HOSTS` nos segredos do mesmo Environment, após verificar a chave do host por um canal administrativo. Caso `develop` ganhe um destino próprio, use o Environment `develop` com credenciais e restrição próprias.
2. Aceite a capacidade medida com dois slots, considerando também a quota do usuário e os demais serviços. Configure `GMM_MIN_AVAILABLE_MB` com a margem aprovada e `GMM_PILOT_POLICY_VERIFIED=true` somente após conferir os avisos e a política. O manifesto gerado no build vincula a página, CSS, arquivos de marca e avisos de licença à revisão da imagem. O operador recusa sobreposição do webroot e confere os arquivos nas URLs canônica e versionada antes de trocar o slot. O processo de admissão ainda verifica espaço na memória antes de iniciar uma candidata.
3. As operações usam a mesma trava no host. Configure as unidades de usuário `guess-my-move-drain.service` e `guess-my-move-drain.timer` a partir dos arquivos de `deploy/`. O operador registra contagem e duração da drenagem. Por padrão, o processo anterior fica disponível por pelo menos cinco minutos. Após o prazo, só é retirado quando os contadores protegidos de salas e rodadas recuperáveis de Cartas chegarem a zero. A falta de qualquer contador bloqueia a retirada. A operação preserva as imagens para recuperação posterior.
4. O status 75 indica uma revisão enfileirada. O temporizador retoma a entrega depois da drenagem ou da liberação de memória. A etapa do GitHub Actions espera por até cerca de 10 minutos, com limite por tentativa. Uma revisão substituída (76) ou ainda pendente ao fim da espera encerra a etapa sem sucesso. O temporizador pode concluir uma revisão pendente depois do prazo. O comando `rollback` volta a criar salas no slot anterior se ele segue disponível. As salas do outro slot continuam vinculadas a ele enquanto o processo estiver alcançável. Se o próprio processo cair, o estado das salas dele é perdido. Uma falha ao conferir o estado do slot exige reconciliação pelo operador antes de reaproveitá-lo.
5. Antes de habilitar o GitHub Actions para a VPS, demonstre a troca com jogadores de teste em Bolinhas e Arranha-Teia, convites, reconexão, afinidade de Cartas antes e depois de troca e reversão, câmera real, recarga no lobby, espera por slot, recusa de uma candidata e saúde sob carga. O retorno inicial à rota legada exige verificar que a candidata não atende sessões recuperáveis, se os processos estiverem acessíveis. Confira HTTPS e avisos no endereço canônico, o redirecionamento alternativo e a landing page. Registre os resultados e peça o aceite do mantenedor.

## Migração para o Docker padrão

O Docker padrão torna os dois projetos Compose visíveis ao gerenciador da VPS. A conta `guess-my-move-publish` recebe uma chave SSH com comando forçado. Ela só pode pedir checagem, carga ou promoção de um SHA. O administrador mantém os executáveis, o Compose, a configuração e o estado. O receptor verifica o arquivo compactado com `gh attestation verify` antes da importação e registra os IDs das duas imagens para a promoção. A verificação exige o workflow `pilot-images.yml` da `main`, o SHA informado e um executor hospedado pelo GitHub. As imagens continuam sendo transferidas diretamente à VPS.

1. Publique primeiro esta revisão pelo fluxo rootless e confirme que o backend em produção reconhece `admissionsPaused`. Atualize também o operador e o controlador rootless com a receita revisada para usar `pause-admissions`, `resume-admissions` e `status`. Essa etapa conserva a rota existente.
2. Instale a receita pelo console administrativo com `sudo bash deploy/install-system.sh CAMINHO_DA_CHAVE_PUBLICA`. Instale uma versão do GitHub CLI com suporte a `gh attestation verify --source-digest`. Em `/etc/guess-my-move-system/receiver.env`, configure a origem, as origens permitidas, o proxy de confiança dos slots, um token próprio de métricas, a margem de memória, as portas privadas e a aprovação da política. Forneça `GH_TOKEN` de leitura para consulta de atestações. Os arquivos de configuração são do administrador e ficam fora do diretório montado nos contêineres.
3. Configure `router.env` com `GMM_BLUE_URL` e `GMM_GREEN_URL` de loopback correspondentes às portas dos slots, além de `GMM_ROUTER_HOST`, `GMM_ROUTER_PORT` e `GMM_TRAEFIK_IP` verificados na VPS. No host atual, a ACL admite o Traefik em `172.16.3.1:18080` e restringe as portas de backend `18081`, `18082` e `18083` ao administrador e à conta do roteador. Reserve a porta livre para o slot azul, reserve para o verde uma porta que o rootless liberará após a troca e mantenha a ACL ativa. Mantenha o novo roteador parado até a troca.
4. Desabilite a entrega automática durante a troca. Defina `GMM_DOCKER_STANDARD=true` nas variáveis do repositório. No Environment `main`, configure `GMM_DEPLOY_USER=guess-my-move-publish` e a credencial correspondente à chave instalada. Execute manualmente o workflow na `main` com `stage_only=true`, o que carrega as imagens atestadas sem promovê-las. Execute como administrador `/opt/guess-my-move-system/receive-system.sh bootstrap SHA`. O slot azul sobe com admissões pausadas. Verifique sua saúde, os limites aplicados, a composição da rede e a margem de recursos antes da troca.
5. Pause admissões no operador rootless, mantenha o roteador atual atendendo e acompanhe `status` até confirmar zero salas e rodadas recuperáveis nos slots existentes. Pare o timer de drenagem rootless durante a transição e confirme novamente os contadores. Pare o roteador rootless e inicie `guess-my-move-system-router.service` na mesma entrada privada. Confira a revisão pública, HTTPS, avisos, API, Socket.IO e a rejeição de acesso direto às portas. Se a validação falhar antes de reabrir admissões, volte ao roteador anterior e reabra as admissões no rootless.
6. Use `receive-system.sh resume-admissions` como administrador. Confirme criação, convites e reconexões. Habilite o novo roteador e `guess-my-move-system-drain.timer` na inicialização e restaure `GMM_ENABLE_VPS_DEPLOY=true`. Valide uma entrega automática, a continuidade de uma sala na promoção e a listagem dos projetos no Docker padrão e no painel.

## Migração para avisos versionados

A partir desta mudança, use [compose.production.yaml](../../../deploy/compose.production.yaml) na instalação do operador. O arquivo de estado, os segredos, as portas, as origens, a trava, o Docker rootless e a janela de drenagem permanecem sob a configuração administrativa já adotada.

1. Antes do merge que ativa o protocolo novo, reserve a troca administrativa sem outra entrega em andamento. Pare temporariamente o timer de drenagem e verifique o estado, a fila e a trava do operador. Preserve cópias dos arquivos instalados, incluindo o Compose e o ambiente do receptor. Mantenha os contêineres atuais em execução.
2. Instale em conjunto `receive.sh`, `operate.sh`, `operate.mjs`, `slot-controller.mjs`, `release-artifacts.mjs`, `pilot-smoke.mjs`, `release-router.mjs`, `compose.isolated.yaml` e `compose.production.yaml` da revisão aprovada no diretório administrativo. Preserve o caminho do comando forçado, os donos, as permissões e o estado. O Compose de produção conserva a configuração do backend e deixa o frontend servir os arquivos da imagem.
3. Confira com a conta e ambiente do operador que `bash operate.sh check-config SHA_DA_REVISAO` passa e que o receptor atende `check-verified SHA_DA_REVISAO`. Use o SHA completo e mantenha `GMM_PILOT_POLICY_VERIFIED` associado à política do piloto. As opções legadas `GMM_PILOT_NOTICES_DIR` e `GMM_PILOT_NOTICE_SHA256` deixam de ser usadas no protocolo novo. Preserve os arquivos antigos enquanto houver um slot legado que possa precisar deles.
4. Retome o timer e integre a PR. O workflow exige `check-verified` antes da transferência e usa `promote-verified` para o deploy. O receptor antigo recusa o protocolo novo. Os contêineres existentes conservam seus arquivos até a substituição pelo fluxo blue-green.
5. A troca marca a candidata como pendente de confirmação no estado. O operador confere a revisão ativa, a home e os arquivos do manifesto pelo HTTPS público. Se a checagem falhar, novas admissões voltam ao slot anterior. A candidata permanece acessível apenas para os vínculos já iniciados e drena pelo mecanismo existente. O temporizador retoma a verificação se o operador for interrompido no meio da troca.
6. Se a instalação administrativa precisar ser desfeita antes da primeira promoção, restaure os arquivos do operador sob a trava, retome o timer e confira a revisão pública. Depois da promoção, use a reversão de slot antes de restaurar o protocolo, mantendo os arquivos e sessões das revisões ainda em drenagem.

## Fluxo da troca

```mermaid
flowchart TD
    merge["Merge na main"] --> ci["CI da revisão integrada"]
    ci --> builds["Imagens Nginx e NestJS do mesmo commit"]
    builds --> delivery["Transferência autenticada após habilitação"]
    delivery --> free{"Slot livre e memória disponível?"}
    free -->|Não| wait["Aguardar drenagem ou margem"]
    wait --> free
    free -->|Sim| checks["Subir candidata e testar em privado"]
    checks --> pass{"Frontend, API, Socket.IO e avisos passam?"}
    pass -->|Não| keep["Manter a versão ativa e abandonar candidata"]
    pass -->|Sim| switch["Ativar candidata"]
    switch --> new["Novas salas vão para o slot ativo"]
    switch --> old["Salas existentes, convites e reconexões ficam no slot original"]
    old --> drain["Retirar slot após janela de reversão e zero sessões recuperáveis"]
    switch --> rollback["Se necessário, reverter novas salas para o slot anterior"]
    new --> lobby["Ao voltar ao lobby, recarregar se houver nova revisão"]
```
