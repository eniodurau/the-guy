---
name: sincronizar-layout
description: Copia o visual e os dados de exemplo do layout HTML (protótipo) para o app e regenera o seed. Use quando o layout mudar.
disable-model-invocation: true
argument-hint: "[caminho do layout .html]"
---

O app é sempre igual ao protótipo. Nunca edite à mão os arquivos gerados; mude o layout e rode o script.

1. Layout: use o caminho em $ARGUMENTS. Sem argumento, use `/mnt/project-files/the-guy-beleza-atualizado.html` se existir; se não, pergunte o caminho.
2. Rode `node scripts/sincronizar-layout.mjs <layout>`. Ele regrava `src/app/layout.css`, `src/lib/icons.ts`, `src/lib/ilustracoes.ts`, `src/lib/layout-data.ts` e `src/components/Logo.tsx`.
3. Rode `node scripts/gerar-seed.mjs` para atualizar `supabase/seed.sql`.
4. Rode `npm run typecheck`. Se der erro, corrija no código do app (telas, `src/lib/*.ts` não gerados) ou no próprio script, nunca nos arquivos gerados.
5. Mostre `git diff --stat` e resuma o que mudou no visual e nos dados.
6. Se os dados das profissionais mudaram, lembre que o seed não roda em produção: mudanças de dados em produção precisam de uma migration (use /nova-migracao).
