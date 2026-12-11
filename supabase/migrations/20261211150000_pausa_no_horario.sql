-- Pausa dentro do dia (ex.: almoço): a profissional não recebe reservas entre break_start e break_end.
alter table public.working_hours add column break_start time, add column break_end time;
alter table public.working_hours add constraint pausa_valida check (
  (break_start is null and break_end is null)
  or (break_start is not null and break_end is not null and break_start > start_time and break_end > break_start and break_end < end_time)
);

-- criar_reserva já confere o horário de atendimento; este gatilho recusa reserva que encosta na pausa.
create or replace function public.conferir_pausa() returns trigger
language plpgsql security definer set search_path = public as $$
declare wh public.working_hours; v_ini timestamp := new.starts_at at time zone 'America/Sao_Paulo'; v_fim timestamp := new.ends_at at time zone 'America/Sao_Paulo';
begin
  select * into wh from public.working_hours where professional_id = new.professional_id and weekday = extract(dow from v_ini);
  if found and wh.break_start is not null and v_ini::time < wh.break_end and v_fim::time > wh.break_start then
    raise exception 'Horário indisponível (pausa da profissional)';
  end if;
  return new;
end $$;
revoke execute on function public.conferir_pausa() from public, anon, authenticated;

drop trigger if exists conferir_pausa on public.bookings;
create trigger conferir_pausa before insert or update of starts_at, ends_at on public.bookings
  for each row execute function public.conferir_pausa();
