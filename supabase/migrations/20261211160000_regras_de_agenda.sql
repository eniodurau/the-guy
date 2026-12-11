-- Regras de agenda:
-- 1) intervalo entre atendimentos da mesma profissional: 10 min no estúdio, 30 min quando um dos dois é em casa (deslocamento);
-- 2) a profissional pode sugerir outro horário para uma reserva que começa daqui a mais de 6 horas; a cliente aceita ou recusa.

create or replace function public.intervalo_entre(a_casa boolean, b_casa boolean) returns interval
language sql immutable set search_path = public as $$
  select case when a_casa or b_casa then interval '30 minutes' else interval '10 minutes' end
$$;

-- confere um horário para a profissional: expediente do dia, horários bloqueados, folgas e intervalo para outras reservas
create or replace function public.motivo_horario_invalido(p_pro uuid, p_ini timestamptz, p_fim timestamptz, p_casa boolean, p_ignorar uuid default null)
returns text language plpgsql stable security definer set search_path = public as $$
declare wh public.working_hours; v_ini timestamp := p_ini at time zone 'America/Sao_Paulo'; v_fim timestamp := p_fim at time zone 'America/Sao_Paulo';
  m_ini int := extract(hour from v_ini) * 60 + extract(minute from v_ini);
  m_fim int := extract(hour from v_fim) * 60 + extract(minute from v_fim);
begin
  select * into wh from public.working_hours where professional_id = p_pro and weekday = extract(dow from v_ini);
  if not found or v_ini::time < wh.start_time or v_fim::time > wh.end_time or v_fim::date <> v_ini::date then
    return 'Fora do horário de atendimento';
  end if;
  if exists (select 1 from unnest(wh.blocked_slots) x where x < m_fim and x + 30 > m_ini) then
    return 'Horário indisponível (a profissional não atende nesse horário)';
  end if;
  if exists (select 1 from public.time_off t where t.professional_id = p_pro and t.starts_at < p_fim and t.ends_at > p_ini) then
    return 'Horário indisponível';
  end if;
  if exists (select 1 from public.bookings o
     where o.professional_id = p_pro and o.id is distinct from p_ignorar
       and o.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada')
       and o.starts_at < p_fim + public.intervalo_entre(p_casa, o.location = 'casa')
       and o.ends_at + public.intervalo_entre(p_casa, o.location = 'casa') > p_ini) then
    return 'Horário muito perto de outro atendimento (intervalo de 10 min no estúdio, 30 min em casa)';
  end if;
  return null;
end $$;

-- o gatilho das reservas passa a conferir tudo (bloqueios + intervalo); vale para criar_reserva e para a troca de horário
create or replace function public.conferir_bloqueios() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_motivo text;
begin
  if new.status not in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada') then return new; end if;
  -- uma reserva por vez para a mesma profissional, senão duas reservas coladas feitas juntas passariam sem o intervalo
  perform pg_advisory_xact_lock(hashtext(new.professional_id::text));
  v_motivo := public.motivo_horario_invalido(new.professional_id, new.starts_at, new.ends_at, new.location = 'casa', new.id);
  if v_motivo is not null then raise exception '%', v_motivo; end if;
  return new;
end $$;
revoke execute on function public.motivo_horario_invalido(uuid, timestamptz, timestamptz, boolean, uuid) from public, anon, authenticated;

-- a agenda da cliente precisa saber se o atendimento ocupado é em casa (intervalo maior)
drop function if exists public.horarios_ocupados(uuid, timestamptz, timestamptz);
create function public.horarios_ocupados(p_professional uuid, p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz, em_casa boolean)
language sql stable security definer set search_path = public as $$
  select b.starts_at, b.ends_at, b.location = 'casa' from public.bookings b
   where b.professional_id = p_professional and b.starts_at < p_to and b.ends_at > p_from
     and p_to - p_from <= interval '31 days' and p_to > now() - interval '1 day'
     and b.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada')
  union all
  select t.starts_at, t.ends_at, false from public.time_off t
   where t.professional_id = p_professional and t.starts_at < p_to and t.ends_at > p_from
     and p_to - p_from <= interval '31 days' and p_to > now() - interval '1 day'
$$;
revoke execute on function public.horarios_ocupados(uuid, timestamptz, timestamptz) from public;
grant execute on function public.horarios_ocupados(uuid, timestamptz, timestamptz) to anon, authenticated;

-- sugestão de novo horário
alter table public.bookings add column suggested_starts_at timestamptz;

create or replace function public.sugerir_horario(p_booking uuid, p_quando timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare b public.bookings; v_motivo text;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or b.professional_id is distinct from public.my_professional_id() then raise exception 'Reserva não encontrada'; end if;
  if b.status not in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada') then raise exception 'Essa reserva não está ativa'; end if;
  if b.starts_at < now() + interval '6 hours' then raise exception 'Só dá para sugerir outro horário para reservas que começam daqui a mais de 6 horas'; end if;
  if p_quando < now() + interval '6 hours' then raise exception 'O novo horário precisa ser daqui a mais de 6 horas'; end if;
  if p_quando = b.starts_at then raise exception 'Escolha um horário diferente'; end if;
  v_motivo := public.motivo_horario_invalido(b.professional_id, p_quando, p_quando + (b.ends_at - b.starts_at), b.location = 'casa', b.id);
  if v_motivo is not null then raise exception '%', v_motivo; end if;
  update public.bookings set suggested_starts_at = p_quando where id = b.id;
end $$;

create or replace function public.responder_sugestao(p_booking uuid, p_aceitar boolean) returns void
language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or b.client_id is distinct from auth.uid() then raise exception 'Reserva não encontrada'; end if;
  if b.suggested_starts_at is null then raise exception 'Não há sugestão de horário'; end if;
  if b.status not in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada') or b.starts_at < now() then
    update public.bookings set suggested_starts_at = null where id = b.id;
    raise exception 'Essa reserva não está mais ativa';
  end if;
  if p_aceitar then
    if b.suggested_starts_at < now() + interval '1 hour' then raise exception 'Esse horário já passou. Combine outro com a profissional.'; end if;
    -- o gatilho e a trava de conflito conferem o novo horário de novo
    update public.bookings set starts_at = b.suggested_starts_at, ends_at = b.suggested_starts_at + (b.ends_at - b.starts_at),
      suggested_starts_at = null where id = b.id;
  else
    update public.bookings set suggested_starts_at = null where id = b.id;
  end if;
end $$;

-- reserva que sai de ativa (cancelada, concluída, falta) perde a sugestão pendente
create or replace function public.limpar_sugestao() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status not in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada') then new.suggested_starts_at := null; end if;
  return new;
end $$;
revoke execute on function public.limpar_sugestao() from public, anon, authenticated;
drop trigger if exists limpar_sugestao on public.bookings;
create trigger limpar_sugestao before update of status on public.bookings for each row execute function public.limpar_sugestao();

revoke execute on function public.sugerir_horario(uuid, timestamptz), public.responder_sugestao(uuid, boolean) from public, anon;
grant execute on function public.sugerir_horario(uuid, timestamptz), public.responder_sugestao(uuid, boolean) to authenticated;
