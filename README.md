# Guess My Move

**Jogos de movimento no navegador, com visão computacional local.**

Use a webcam para jogar cartas de gestos, disputar bolinhas de gude em Bolita, explorar cidades em Teia Urbana e formar acordes no Violão no Ar. O Guess My Move é um projeto open source em TypeScript: o MediaPipe detecta mãos e rosto no próprio navegador, e os núcleos dos jogos transformam esses sinais em ações.

[Começar](#executar-localmente) · [Como jogar](docs/games.md) · [Identidade visual](docs/product/visual-identity.md) · [Contribuir](CONTRIBUTING.md) · [Segurança](SECURITY.md) · [Conduta](CODE_OF_CONDUCT.md) · [Issues](https://github.com/wezercarvalho/guess-my-move/issues) · [Licença MIT](LICENSE)

<p align="center">
  <img src="docs/assets/tutorials/menu.png" width="720" alt="Menu inicial do Guess My Move com o título “Jogue com as mãos.” e os cartões de Bolita e Teia Urbana, cada um com o botão para jogar.">
</p>

## Jogos disponíveis

| Jogo                     | Experiência                                                                                                                                                                                       | Página          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| **Cartas de gestos**     | Escolha entre quatro cartas de oscilação da mão em três categorias, em português ou inglês. Treino local ou competitivo experimental com tempo e pontos no servidor.                              | `/cards.html`   |
| **Bolita**               | Modos **Bete**, **Triângulo** e **Cova**, com tiro por pinça ou estalo experimental. Jogue localmente contra a meta ou o bot, ou online com outra pessoa.                                         | `/marbles.html` |
| **Teia Urbana**          | Lance teias, balance e escale usando mãos e cabeça. Explore Midtown Manhattan no modo **Viajante**. Coopere online com outra pessoa na mesma cidade ou use controles por teclado.                 | `/swing.html`   |
| **Violão no Ar (Alpha)** | Forme Em, Am, D, C ou G sobre o braço projetado no vídeo e bata com a outra mão para ouvir o acorde reconhecido. Reconhecimento experimental, ainda sem validação com câmera real após a revisão. | `/guitar.html`  |

O menu inicial destaca Bolita e Teia Urbana. Cartas de gestos e Violão no Ar podem ser acessados pelas páginas da tabela. No multiplayer de bolinhas, a sala mostra apelidos, participantes, prontidão, vez atual, próximo jogador e resultado. As duas pessoas podem confirmar uma nova partida na mesma sala.

**Estado do projeto:** experimental e em desenvolvimento ativo. Compatibilidade de referência: Chrome desktop com webcam. Reconhecimento, calibragem e desempenho ainda precisam de validação em diferentes pessoas, dispositivos e condições de iluminação; os testes automatizados não substituem esses testes com câmera real. Uma IA jogadora que adivinha mímicas é uma possibilidade futura, não uma funcionalidade atual.

## Veja como se joga

Os GIFs abaixo saem do próprio jogo. Uma mão animada faz o gesto, e o gerador entrega os mesmos pontos ao jogo no lugar da câmera. O tiro, a mira, a física e as teias são a reação real do jogo; nenhuma pessoa ou câmera real aparece. A mão é sintética: os GIFs mostram o gesto esperado, mas não comprovam a precisão com câmera real.

### Bolita: tiro de pinça

<p align="center">
  <img src="docs/assets/tutorials/bolita-pinca.gif" width="600" alt="Na Bete, uma mão animada fecha a pinça perto da bolinha azul, puxa para a esquerda esticando o elástico da mira e abre os dedos. A bolinha rola até o alvo, e o aviso muda para “Rodada: Venceu”.">
</p>

1. Feche a pinça, com polegar e indicador juntos.
2. Puxe a mão para longe do alvo, como um estilingue. A seta mostra a direção e a força.
3. Abra os dedos para atirar.

### Teia Urbana: lançar e alternar teias

<p align="center">
  <img src="docs/assets/tutorials/teia-urbana-teia.gif" width="540" alt="Em Midtown Manhattan, duas mãos animadas aparecem. A esquerda faz a pose de teia, com indicador e mindinho esticados, e a teia prende num prédio. Depois a direita lança outra teia enquanto a esquerda abre a palma, e a velocidade aumenta. No fim, as duas palmas abertas soltam a teia.">
</p>

1. Mostre as duas mãos à câmera depois da calibragem.
2. Estique o indicador e o mindinho para lançar a teia do lado daquela mão.
3. Alterne as mãos para balançar. A palma aberta solta a teia.

## Executar localmente

Requisitos: Git, **Node.js 26.13.1 ou superior da linha 26** (ver [`.node-version`](.node-version)), **Yarn 4.18.1** e Chrome desktop. A câmera exige permissão do navegador e um contexto seguro: `localhost` no desenvolvimento ou HTTPS na hospedagem.

```sh
git clone https://github.com/wezercarvalho/guess-my-move.git
cd guess-my-move
npm install --global corepack@0.36.0
corepack enable
yarn install --immutable
yarn dev:web
```

O Corepack é instalado explicitamente para preparar o Yarn. Abra o endereço exibido pelo Vite, normalmente `http://localhost:5173`, e escolha um jogo.

Na primeira execução, o script prepara o WebAssembly e baixa os modelos do MediaPipe com verificação de SHA-256. Esse preparo precisa de internet; execuções seguintes reutilizam os arquivos em cache. Os modelos são servidos pelo próprio app e não são versionados no Git.

### Cartas: treino e competitivo

Em `/cards.html`, selecione idioma, categoria, dificuldade e carta. **Treino local** funciona sem backend; **Competitivo experimental** exige `yarn dev:server` e só começa após ativar a câmera. Antes de iniciar, a tela informa o envio de ângulos escalares ao servidor. Imagens e landmarks permanecem locais. As quatro cartas usam o mesmo avaliador de oscilação: não há classificação semântica da mímica.

O servidor determina reconhecimento, prazo de 10 s e pontuação. Acerto vale de 50% a 100% dos pontos-base (100 fácil, 200 médio), conforme o tempo restante; timeout/cancelamento valem zero. Sem ranking ou premiação: sinais do dispositivo não provam identidade ou presença. Veja [regras e contratos](docs/games.md#cartas-de-gestos).

### Jogar bolinhas online

Com o frontend em execução, abra outro terminal na raiz do projeto:

```sh
yarn dev:server
```

1. Abra `/marbles.html`, selecione **Online**, informe um apelido e crie uma sala no modo desejado.
2. A outra pessoa informa seu próprio apelido e entra pelo código da sala.
3. Ambas confirmam **Estou pronto**. A interface indica quem joga e quem será o próximo; a câmera é usada para atirar na própria vez.
4. Ao terminar, ambas confirmam a revanche para jogar novamente na mesma sala.

Para testar em uma máquina, use dois contextos de navegador separados. Salas comportam duas pessoas e ficam na memória de uma única instância do servidor. Uma desconexão pausa a partida por até 60 segundos; a credencial temporária da aba permite retomá-la após reconectar ou recarregar. Sair da sala a encerra; reiniciar o servidor perde as salas. Salas sem atividade expiram: por padrão, após 5 minutos em espera, 15 minutos durante a partida ou 5 minutos após o resultado. A janela de reconexão continua sendo de 60 segundos.

O servidor aceita, por padrão, as origens locais da porta 5173. Se o Vite usar outra porta ou você configurar hospedagem, ajuste `ALLOWED_ORIGINS`; confira os [limites e a configuração de proxy](docs/development-context/operations/local-development.md#limites-e-operação-do-multiplayer).

O Vite encaminha `/socket.io` e `/api` para `127.0.0.1:3000`. Para acesso em outros dispositivos, é necessário configurar HTTPS, a origem compartilhada entre web e servidor e suporte a WebSocket. Os comandos acima iniciam o ambiente local; não publicam uma instância na internet. Veja o [guia de desenvolvimento local](docs/development-context/operations/local-development.md).

### Jogar Teia Urbana no cooperativo

Com `yarn dev:server` e `yarn dev:web` em execução, abra `/swing.html` em dois contextos de navegador. Escolha **Cooperativo online**, informe um apelido e crie uma sala em Midtown Manhattan. A outra pessoa entra pelo código; ambas confirmam **Estou pronto**. Coletem os sinais luminosos juntos, usando mãos/cabeça ou teclado. O painel mostra os participantes e o progresso.

O servidor simula os movimentos e os objetivos. Quedas pausam a sessão e reservam a vaga por 60 segundos; a retomada é automática enquanto a página permanece aberta. A credencial fica somente em memória: recarregar a página perde o acesso à vaga. Ao concluir, ambas confirmam **Nova partida** na mesma sala. Nenhuma imagem ou landmark é enviado. Consulte o [guia dos jogos](docs/games.md).

## Privacidade por arquitetura

- **Mãos e rosto são processados no navegador.** Imagens, vídeos e landmarks não são enviados ao servidor, gravados ou registrados em logs.
- A câmera depende da permissão explícita do navegador, com indicador de captura e opção de pará-la.
- O modo local funciona sem o backend de multiplayer e sem chaves de provedores de IA.
- No competitivo de cartas, recebe apenas ângulos escalares/null e sequência; tokens e rodadas ficam em memória por um prazo de 40 s nas cartas atuais, com varredura a cada segundo, sem logs de amostras.
- No online, o servidor recebe apelidos efêmeros, acesso e comandos da sala, tiros e estado da partida. Não há contas nem banco de dados; as bolinhas guardam a credencial de retomada em `sessionStorage`, enquanto Teia Urbana a mantém somente em memória da página.

Detalhes: [privacidade e segredos](docs/development-context/security/privacy-and-secrets.md).

## Estrutura e tecnologias

| Diretório                              | Responsabilidade                                                                         |
| -------------------------------------- | ---------------------------------------------------------------------------------------- |
| [`apps/web`](apps/web)                 | Interface React + Vite, visão local com MediaPipe e cena 3D com Three.js.                |
| [`apps/server`](apps/server)           | NestJS com HTTP nativo + Socket.IO: salas, estado autoritativo das partidas e reconexão. |
| [`packages/core`](packages/core)       | Contratos, cartas, avaliação de gestos e rodadas.                                        |
| [`packages/marbles`](packages/marbles) | Física 2D, tiros e regras das bolinhas.                                                  |
| [`packages/swing`](packages/swing)     | Física 3D, teias, escalada e lógica do olhar.                                            |

Os núcleos são TypeScript puro: não dependem de DOM, câmera ou rede. Essa separação permite testar regras e física sem acessar uma webcam. Consulte o [guia de arquitetura](docs/development-context/architecture/architecture-guide.md).

## Desenvolvimento e contribuição

Antes do primeiro push, instale o hook local com `node scripts/git-hooks/install.mjs`.

Contribuições com correções, documentação e relatos de testes são bem-vindas. Comece pelo [guia de contribuição](CONTRIBUTING.md): ele explica como reportar problemas, preparar o ambiente e enviar uma PR.

| Comando                      | Uso                                       |
| ---------------------------- | ----------------------------------------- |
| `yarn dev:web`               | Preparar modelos e iniciar o frontend.    |
| `yarn dev:server`            | Iniciar o servidor dos dois jogos online. |
| `yarn check:static`          | Verificar tipos e lint.                   |
| `yarn test`                  | Executar os testes dos workspaces.        |
| `yarn build`                 | Compilar todos os workspaces.             |
| `yarn check:all`             | Executar gates de código e contratos.     |
| `yarn docs:format:check`     | Verificar a formatação da documentação.   |
| `yarn security:dependencies` | Auditar dependências.                     |

Para visualizar o frontend compilado, execute `yarn build` e depois `yarn workspace @guess-my-move/web preview`. O preview não inicia o servidor de multiplayer.

### Imagens e GIFs de tutorial

O menu e os GIFs de [Veja como se joga](#veja-como-se-joga) são regenerados por `yarn workspace @guess-my-move/web tutorials:capture`. O comando é opcional e não faz parte dos gates. Ele sobe o Vite com o MediaPipe trocado pelos roteiros de [`apps/web/src/tutorials`](apps/web/src/tutorials) e grava a página com o Playwright. Depois, monta os arquivos em [`docs/assets/tutorials`](docs/assets/tutorials) com Python 3 e Pillow. A captura falha se o jogo não registrar o acerto da bolinha ou as duas teias. Os dois requisitos ficam fora do `package.json`: informe `GMM_PLAYWRIGHT_PATH` (e, se quiser, `GMM_CHROMIUM_PATH`) e `GMM_PYTHON` quando `python3` não estiver no `PATH`. Para gerar só parte, passe os nomes: `menu`, `bolita` ou `teia`.

## Documentação

- [Como jogar e ajustar a câmera](docs/games.md)
- [Contratos HTTP/eventos e observabilidade](docs/development-context/contracts/backend-api.md)
- [Como contribuir](CONTRIBUTING.md)
- [Política de segurança](SECURITY.md)
- [Código de conduta](CODE_OF_CONDUCT.md)
- [Produto e escopo](docs/product/PROJECT_SPEC.md)
- [Contexto técnico: arquitetura, qualidade, CI e operações](docs/development-context/README.md)
- [Estratégias de desenvolvimento](docs/development-strategies/README.md) e [catálogo de specs](specs/README.md)
- [Pesquisa sobre uma futura IA jogadora](docs/research/multimodal-model-selection.md)
- [Orientações para agentes de desenvolvimento](AGENTS.md)

## Licença e atribuições

O código do projeto é distribuído sob a [licença MIT](LICENSE). Copyright (c) 2026 Wezer Carvalho.

Dados das cidades reais vêm dos colaboradores do **OpenStreetMap**, sob **ODbL**, com atribuição exibida no jogo. As fontes locais incluem seus avisos **OFL** em [`apps/web/src/design/fonts`](apps/web/src/design/fonts). Dependências e dados de terceiros mantêm suas próprias licenças.

Consulte a [auditoria de licenças e atribuições de terceiros](docs/development-context/security/third-party-licenses.md). O build web inclui uma página de licenças e avisos, sem equivaler a autorização de redistribuição. Os modelos MediaPipe e componentes transitivos com licença ou avisos pendentes não estão liberados para distribuição pública; a MIT do código não substitui essa verificação.
