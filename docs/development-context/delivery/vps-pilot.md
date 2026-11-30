# Atualização do piloto na VPS

O `pr-gate` verifica as PRs. Após a integração na `main`, outro workflow verifica o commit integrado e constrói as duas imagens do mesmo SHA. Com a entrega desabilitada, o job de build roda sem Environment. Com `GMM_ENABLE_VPS_DEPLOY=true` nas variáveis do repositório, o job de entrega entra no Environment `main` e executa o mesmo build antes de transferir as imagens por SSH.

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
2. Aceite a capacidade medida com dois slots, considerando também a quota do usuário e os demais serviços. Configure `GMM_MIN_AVAILABLE_MB` com a margem aprovada e `GMM_PILOT_POLICY_VERIFIED=true` somente após conferir os avisos e a política. A verificação privada compara as duas URLs da página de avisos com o hash `GMM_PILOT_NOTICE_SHA256` aprovado pelo mantenedor. O processo de admissão ainda verifica espaço na memória antes de iniciar uma candidata.
3. As operações usam a mesma trava no host. Configure as unidades de usuário `guess-my-move-drain.service` e `guess-my-move-drain.timer` a partir dos arquivos de `deploy/`. O operador registra contagem e duração da drenagem. Por padrão, o processo anterior fica disponível por pelo menos cinco minutos. Após o prazo, só é retirado quando os contadores protegidos de salas e rodadas recuperáveis de Cartas chegarem a zero. A falta de qualquer contador bloqueia a retirada. A operação preserva as imagens para recuperação posterior.
4. O status 75 indica uma revisão enfileirada. O temporizador retoma a entrega depois da drenagem ou da liberação de memória. Uma revisão mais nova pode substituir uma atualização pendente. O comando `rollback` volta a criar salas no slot anterior se ele segue disponível. As salas do outro slot continuam vinculadas a ele enquanto o processo estiver alcançável. Se o próprio processo cair, o estado das salas dele é perdido. Uma falha ao conferir o estado do slot exige reconciliação pelo operador antes de reaproveitá-lo.
5. Antes de habilitar o GitHub Actions para a VPS, demonstre a troca com jogadores de teste em Bolinhas e Arranha-Teia, convites, reconexão, afinidade de Cartas antes e depois de troca e reversão, câmera real, recarga no lobby, espera por slot, recusa de uma candidata e saúde sob carga. O retorno inicial à rota legada exige verificar que a candidata não atende sessões recuperáveis, se os processos estiverem acessíveis. Confira HTTPS e avisos no endereço canônico, o redirecionamento alternativo e a landing page. Registre os resultados e peça o aceite do mantenedor.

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
    checks --> pass{"Frontend, API e Socket.IO passam?"}
    pass -->|Não| keep["Manter a versão ativa e abandonar candidata"]
    pass -->|Sim| switch["Ativar candidata"]
    switch --> new["Novas salas vão para o slot ativo"]
    switch --> old["Salas existentes, convites e reconexões ficam no slot original"]
    old --> drain["Retirar slot após janela de reversão e zero sessões recuperáveis"]
    switch --> rollback["Se necessário, reverter novas salas para o slot anterior"]
    new --> lobby["Ao voltar ao lobby, recarregar se houver nova revisão"]
```
