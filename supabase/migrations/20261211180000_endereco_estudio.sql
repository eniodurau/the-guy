-- Endereço completo do estúdio. Fica numa tabela separada: a vitrine mostra só o bairro;
-- a cliente vê o endereço completo só depois que a reserva no estúdio é confirmada (função endereco_estudio).
create table public.studio_addresses (
  professional_id uuid primary key references public.professionals on delete cascade,
  cep text not null check (cep ~ '^[0-9]{5}-?[0-9]{3}$'),
  street text not null check (length(street) between 1 and 120),
  number text not null check (length(number) between 1 and 20),
  complement text not null default '' check (length(complement) <= 60),
  updated_at timestamptz not null default now()
);
alter table public.studio_addresses enable row level security;
create policy "profissional cuida do endereço do estúdio" on public.studio_addresses for all to authenticated
  using (professional_id = public.my_professional_id()) with check (professional_id = public.my_professional_id());
grant select, delete on public.studio_addresses to authenticated;
grant insert (professional_id, cep, street, number, complement), update (professional_id, cep, street, number, complement) on public.studio_addresses to authenticated;
create or replace function public.endereco_atualizado() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
revoke execute on function public.endereco_atualizado() from public, anon, authenticated;
create trigger endereco_atualizado before update on public.studio_addresses for each row execute function public.endereco_atualizado();

-- endereço do estúdio para uma reserva: só a cliente (reserva confirmada) ou a própria profissional
create or replace function public.endereco_estudio(p_booking uuid) returns text
language sql stable security definer set search_path = public as $$
  select concat_ws(', ', a.street, a.number, nullif(a.complement, '')) || ' · ' || n.name || ' · CEP ' || a.cep
    from public.bookings b
    join public.studio_addresses a on a.professional_id = b.professional_id
    join public.professionals p on p.id = b.professional_id
    join public.neighborhoods n on n.id = p.neighborhood_id
   where b.id = p_booking and b.location = 'estudio'
     and ((b.client_id = auth.uid() and b.status = 'confirmada' and b.starts_at > now() - interval '1 day') or b.professional_id = public.my_professional_id())
$$;
revoke execute on function public.endereco_estudio(uuid) from public, anon;
grant execute on function public.endereco_estudio(uuid) to authenticated;

-- conta da profissional excluída (user_id vira null): apaga o endereço do estúdio (LGPD)
create or replace function public.apagar_endereco_estudio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is null and old.user_id is not null then delete from public.studio_addresses where professional_id = new.id; end if;
  return new;
end $$;
revoke execute on function public.apagar_endereco_estudio() from public, anon, authenticated;
drop trigger if exists apagar_endereco_estudio on public.professionals;
create trigger apagar_endereco_estudio after update of user_id on public.professionals
  for each row execute function public.apagar_endereco_estudio();
