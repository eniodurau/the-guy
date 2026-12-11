---
name: nova-migracao
description: Cria uma migration do Supabase no padrão do projeto (com GRANTs e RLS) e prepara o SQL para aplicar em produção.
disable-model-invocation: true
argument-hint: "<o que a migration faz>"
---

Crie uma migration para: $ARGUMENTS

1. Nome: `supabase/migrations/<AAAAMMDDHHMMSS>_<nome_curto_em_portugues>.sql`, com timestamp maior que o da última migration da pasta.
2. Primeira linha: um comentário em português dizendo o que muda.
3. Tabela nova precisa de:
   - `alter table ... enable row level security;` e as políticas (quem vê, quem grava).
   - GRANTs explícitos para `anon` e/ou `authenticated` (projetos novos do Supabase não liberam nada sozinhos; veja `20261210130000_permissoes.sql`).
4. Reservas só mudam pelas funções `criar_reserva` e `acao_reserva` (security definer). Não libere insert/update direto em `bookings`.
5. Faça o SQL poder rodar duas vezes sem quebrar (`if not exists`, `on conflict do nothing`, `not exists`).
6. Se o MCP do Supabase estiver ligado: rode `list_migrations` para comparar com produção e só use `apply_migration` depois que a pessoa disser sim. Depois rode `get_advisors` (security) e conte o resultado.
7. Sem o MCP: copie o SQL para `/mnt/project-files/app/<nome>.sql` (se a pasta existir) e diga à pessoa para colar no SQL Editor do Supabase.
