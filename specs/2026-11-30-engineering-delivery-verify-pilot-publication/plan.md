# Plano

## Constitution Check — pré-design

O incidente e o comportamento esperado estão identificados. Os avisos, o acesso do piloto e a continuidade de sessões permanecem requisitos. A aprovação antecipada da implementação e da PR foi registrada na clarificação.

## Design

- Gerar um manifesto dos arquivos da revisão depois do build. Conferir o HTML, os arquivos de interface referenciados e os avisos servidos pela candidata.
- Versionar a configuração de produção sem sobreposição dos avisos. Exigir o protocolo de confirmação do receptor para que a configuração anterior não possa sinalizar sucesso.
- Registrar a troca com confirmação pendente no estado atômico. Validar revisão e arquivos no endereço público. Em falha, devolver novas admissões ao slot anterior e preservar o slot candidato para drenagem.
- Aguardar a publicação por tempo limitado no GitHub Actions. Quando a revisão for substituída ou o prazo terminar, registrar o resultado sem sucesso de publicação.
- Instalar a configuração administrativa de forma controlada antes da primeira promoção nova. Preservar o estado, a chave, as unidades, a janela de drenagem e os controles de rede.

## Constitution Check — pós-design

A mudança usa a trava e a afinidade existentes. Os testes terão loopback e imagens efêmeras, e a PR registrará os limites da validação administrativa. Nenhuma permissão é ampliada.
