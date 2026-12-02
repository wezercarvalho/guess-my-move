# Validação

## Estado

A revisão está em validação, com aceite de merge a cargo do mantenedor.

## Evidências

- A regressão da preparação falhou na base. Depois do ajuste, passaram 38 testes de Bolita e câmera.
- O teste da configuração comum falhou na base e passou após a mudança. O Nginx da imagem do projeto retornou CSP nas seis entradas HTML, inclusive nas URLs com prefixo de revisão. Uma resposta JSON ficou fora da política de páginas.
- O build local compilou o frontend e o servidor e gerou os avisos de licenças.
- As prévias foram geradas do build em desktop e celular. O guia visual registra os estados e os blocos abaixo da dobra como parte da revisão.

- FR-006 e FR-007: as regressões da posição da ação e do apelido persistido falharam na base. As duas suítes afetadas passaram após o ajuste, com 37 testes. No Chromium, em 320, 390 e 1440 px, a pessoa convidada entrou pelo código e jogou o modo Cova definido pelo anfitrião, mesmo com outro modo selecionado na preparação. Recarregar recuperou o apelido digitado, e limpar o campo removeu a preferência.

## Gate 3 — Convergência validada

- **Veredito:** pendente de aceite do mantenedor.
