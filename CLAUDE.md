# The Guy Beleza

App de agendamento de beleza em Curitiba (PWA). A cliente vê a agenda da profissional e marca sozinha, no estúdio ou em casa. Tudo em português: telas, commits, PRs e respostas.

## Stack
- Next.js 16 (App Router) + React 19 + TypeScript. As telas são client components; o supabase-js roda no navegador (sem SSR de login).
- Supabase (Postgres, RLS, login por código de 6 dígitos no e-mail). Sem `.env.local` o app roda em "modo demonstração" (localStorage + profissionais de exemplo).
- Vercel (cada PR ganha link de teste; `main` vai para o ar).
- Verificação: `npm run typecheck` (não há lint nem testes).

## Regras do código
- O app é sempre igual ao protótipo HTML. Arquivos gerados por `scripts/sincronizar-layout.mjs` (`src/app/layout.css`, `src/lib/icons.ts`, `src/lib/ilustracoes.ts`, `src/lib/layout-data.ts`, `src/components/Logo.tsx`) e `supabase/seed.sql` não se editam à mão: use `/sincronizar-layout`. Ajustes só do app ficam em `src/app/app.css`.
- Regras de negócio no navegador ficam em `src/lib/rules.ts`; quem garante de verdade é o banco.
- Banco muda só por migration nova em `supabase/migrations/` (use `/nova-migracao`). Tabela nova precisa de RLS e GRANTs explícitos.
- Reservas só são criadas/alteradas pelas funções `criar_reserva` e `acao_reserva`. Não libere insert/update direto em `bookings`.
- Coloração = `services.price_from` (preço "a partir de"), não é categoria. Categorias: cabelos, unhas, cilios, sobrancelha, maquiagem, personal.
- Pagamento no piloto: Pix direto para a chave da profissional; comissão de 15% registrada na reserva.

## Cuidados
- CPF, endereço, celular e fotos são dados pessoais (LGPD): pedir só o necessário, nunca em URL ou log.
- Nunca colocar chave secreta do Supabase no código nem em variável `NEXT_PUBLIC_*`.
- Antes de PR que mexe em banco, login ou pagamento, rode o subagente `revisor-seguranca`.
