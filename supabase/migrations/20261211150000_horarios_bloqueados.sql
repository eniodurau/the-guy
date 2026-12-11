-- Horários bloqueados dentro do dia (almoço, compromisso...): a profissional marca, numa grade de 30 em 30 min,
-- os horários em que não atende. Cada valor = início do bloco em minutos desde 0h (ex.: 720 = 12:00 até 12:30).
alter table public.working_hours add column blocked_slots int[] not null default '{}';

create or replace function public.blocos_validos(b int[], ini time, fim time) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(array_length(b, 1), 0) <= 48 and not exists (
    select 1 from unnest(b) x
    where x % 30 <> 0 or x < extract(epoch from ini) / 60 or x + 30 > extract(epoch from fim) / 60)
$$;
alter table public.working_hours add constraint blocos_validos check (public.blocos_validos(blocked_slots, start_time, end_time));

-- criar_reserva já confere o horário de atendimento; este gatilho recusa reserva que encosta num bloco bloqueado.
create or replace function public.conferir_bloqueios() returns trigger
language plpgsql security definer set search_path = public as $$
declare wh public.working_hours; v_ini timestamp := new.starts_at at time zone 'America/Sao_Paulo'; v_fim timestamp := new.ends_at at time zone 'America/Sao_Paulo';
  m_ini int := extract(hour from v_ini) * 60 + extract(minute from v_ini);
  m_fim int := extract(hour from v_fim) * 60 + extract(minute from v_fim);
begin
  select * into wh from public.working_hours where professional_id = new.professional_id and weekday = extract(dow from v_ini);
  if found and exists (select 1 from unnest(wh.blocked_slots) x where x < m_fim and x + 30 > m_ini) then
    raise exception 'Horário indisponível (a profissional não atende nesse horário)';
  end if;
  return new;
end $$;
revoke execute on function public.conferir_bloqueios() from public, anon, authenticated;

drop trigger if exists conferir_bloqueios on public.bookings;
create trigger conferir_bloqueios before insert or update of starts_at, ends_at on public.bookings
  for each row execute function public.conferir_bloqueios();
