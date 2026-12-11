-- Aprovar parceiras pelo app: situação do pedido, quem pode ver e funções de aprovar/recusar (só equipe = role admin).

alter table public.partner_applications add column if not exists status text not null default 'pendente';
alter table public.partner_applications add column if not exists professional_id uuid references public.professionals;
alter table public.partner_applications add column if not exists decided_at timestamptz;
do $$ begin
  alter table public.partner_applications add constraint partner_applications_status check (status in ('pendente', 'aprovada', 'recusada'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.partner_applications add constraint partner_applications_textos_curtos check (
    char_length(name) <= 80 and char_length(neighborhood) <= 60 and char_length(instagram) <= 40 and char_length(whatsapp) <= 30) not valid;
exception when duplicate_object then null; end $$;

-- Pedido sempre ligado à conta de quem pede (ninguém cria pedido em nome de outra pessoa).
drop policy if exists "qualquer pessoa pode se candidatar" on public.partner_applications;
drop policy if exists "pessoa logada pede para ser parceira" on public.partner_applications;
create policy "pessoa logada pede para ser parceira" on public.partner_applications for insert to authenticated
  with check (user_id = auth.uid() and status = 'pendente' and public.my_professional_id() is null);
-- um pedido pendente por conta
create unique index if not exists partner_applications_um_pendente on public.partner_applications (user_id) where status = 'pendente';
revoke insert on public.partner_applications from anon, authenticated;
grant insert (name, category_id, neighborhood, instagram, whatsapp, home_service) on public.partner_applications to authenticated;

drop policy if exists "vejo meu pedido e a equipe vê todos" on public.partner_applications;
create policy "vejo meu pedido e a equipe vê todos" on public.partner_applications for select to authenticated
  using (user_id = auth.uid() or public.my_role() = 'admin');
grant select on public.partner_applications to authenticated;

-- Aprovar: cria (ou reaproveita) o perfil de profissional da conta, ativo, e marca o pedido.
create or replace function public.aprovar_parceira(p_app uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare a public.partner_applications; v_pro uuid; v_bairro int;
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Só a equipe do The Guy pode aprovar'; end if;
  select * into a from public.partner_applications where id = p_app for update;
  if not found then raise exception 'Pedido não encontrado'; end if;
  if a.status <> 'pendente' then raise exception 'Este pedido já foi %', a.status; end if;
  if a.user_id is null then raise exception 'Pedido sem conta: peça para ela entrar no app e se cadastrar de novo'; end if;
  select id into v_bairro from public.neighborhoods where name = a.neighborhood;
  if v_bairro is null then select min(id) into v_bairro from public.neighborhoods; end if;
  select id into v_pro from public.professionals where user_id = a.user_id;
  if v_pro is null then
    insert into public.professionals (user_id, display_name, neighborhood_id, whatsapp, instagram, home_service, active, verified)
    values (a.user_id, left(a.name, 60), v_bairro, a.whatsapp, left(a.instagram, 40), a.home_service, true, false)
    returning id into v_pro;
  end if; -- se já existia, não mexe em "active" (a equipe pode ter desativado de propósito)
  update public.profiles set role = 'profissional' where id = a.user_id and role = 'cliente';
  update public.partner_applications set status = 'aprovada', professional_id = v_pro, decided_at = now() where id = p_app;
  return v_pro;
end $$;

create or replace function public.recusar_parceira(p_app uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Só a equipe do The Guy pode recusar'; end if;
  update public.partner_applications set status = 'recusada', decided_at = now() where id = p_app and status = 'pendente';
  if not found then raise exception 'Pedido não encontrado ou já decidido'; end if;
end $$;

revoke execute on function public.aprovar_parceira(uuid), public.recusar_parceira(uuid) from public, anon;
grant execute on function public.aprovar_parceira(uuid), public.recusar_parceira(uuid) to authenticated;
