# Plano

## Constitution Check — pré-design

- PASS. A política do navegador restringe conexões. As mudanças locais de apresentação preservam consentimento, vídeo e estados online.

## Abordagem

O Nginx envia `connect-src 'self'` nas respostas HTML. O Vite espelha a restrição em desenvolvimento e preview. Remover as declarações por página, agora cobertas pelo cabeçalho, e validar as entradas diretas e versionadas.

Na Bolita, reusar os controles de tiro existentes com uma apresentação detalhada para a preparação. Mostrar o painel de rodada quando houver conteúdo de rodada ou sala e anunciar status de câmera fora dele quando necessário. Manter o elemento de vídeo montado e recolher sua área enquanto inativo. Agrupar o aviso no painel da câmera e apresentar o guia antes do diagnóstico.

## Verificação

Exercitar a regressão antes do ajuste, executar as suítes afetadas, build, verificador de specs e E2E em Chromium. Testar a configuração do Nginx em imagem isolada antes de propor integração.

## Constitution Check — pós-design

- PASS. O frontend e o proxy continuam na própria origem. As exceções e o aceite de produção exigem revisão separada.
