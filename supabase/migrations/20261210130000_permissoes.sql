-- Permissões das tabelas para o app (chave publishable/anon e pessoas logadas).
-- Projetos novos do Supabase não liberam as tabelas sozinhos; quem decide o que cada um vê
-- continua sendo a RLS (as políticas da migration inicial).
grant usage on schema public to anon, authenticated;

-- vitrine: qualquer pessoa pode ver
grant select on public.neighborhoods, public.categories, public.professionals, public.services, public.working_hours to anon, authenticated;
grant insert on public.partner_applications to anon, authenticated;

-- pessoas logadas
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.addresses to authenticated;
grant update on public.professionals to authenticated;
grant insert, update, delete on public.services, public.working_hours to authenticated;
grant select, insert, update, delete on public.time_off to authenticated;
grant select on public.bookings to authenticated;
grant usage, select on all sequences in schema public to authenticated;
