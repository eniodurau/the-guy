-- Vários serviços com a mesma profissional numa reserva só (ex.: pé e mão seguidos, ou um de manhã e outro à tarde).
-- Cada serviço continua sendo uma linha em bookings (status, cancelamento e chat de cada um), ligadas pela coluna grupo.
-- Serviços seguidos no mesmo lugar não pedem intervalo entre eles, e em casa o deslocamento é cobrado uma vez só.

alter table public.bookings add column if not exists grupo uuid;
-- deslocamento cheio calculado na criação (em grupo, o travel_fee pode ficar 0 enquanto o serviço for seguido de outro)
alter table public.bookings add column if not exists deslocamento_cheio numeric(8,2) not null default 0;
create index if not exists bookings_grupo_idx on public.bookings (grupo) where grupo is not null;
grant select (grupo) on public.bookings to authenticated;

-- confere um horário para a profissional; reservas do mesmo grupo e no mesmo lugar (mesmo endereço, se em casa) podem encostar
drop function if exists public.motivo_horario_invalido(uuid, timestamptz, timestamptz, boolean, uuid);
create or replace function public.motivo_horario_invalido(p_pro uuid, p_ini timestamptz, p_fim timestamptz, p_casa boolean,
  p_ignorar uuid default null, p_grupo uuid default null, p_endereco text default null)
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
  if exists (select 1 from public.bookings o,
       lateral (select case
         when p_grupo is not null and o.grupo = p_grupo and (o.location = 'casa') = p_casa
              and (not p_casa or o.address_text is not distinct from p_endereco) then interval '0'
         else public.intervalo_entre(p_casa, o.location = 'casa') end as gap) g
     where o.professional_id = p_pro and o.id is distinct from p_ignorar
       and o.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada')
       and o.starts_at < p_fim + g.gap
       and o.ends_at + g.gap > p_ini) then
    return 'Horário muito perto de outro atendimento (intervalo de 10 min no estúdio, 30 min em casa)';
  end if;
  return null;
end $$;
revoke execute on function public.motivo_horario_invalido(uuid, timestamptz, timestamptz, boolean, uuid, uuid, text) from public, anon, authenticated;

create or replace function public.conferir_bloqueios() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_motivo text;
begin
  if new.status not in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada') then return new; end if;
  -- uma reserva por vez para a mesma profissional, senão duas reservas coladas feitas juntas passariam sem o intervalo
  perform pg_advisory_xact_lock(hashtext(new.professional_id::text));
  v_motivo := public.motivo_horario_invalido(new.professional_id, new.starts_at, new.ends_at, new.location = 'casa', new.id, new.grupo, new.address_text);
  if v_motivo is not null then raise exception '%', v_motivo; end if;
  return new;
end $$;

-- corpo de criar_reserva, agora com o grupo. Só é chamada por criar_reserva e criar_reservas (nunca direto pelo app).
create or replace function public.criar_reserva_no_grupo(
  p_service uuid, p_starts_at timestamptz, p_location text, p_address uuid,
  p_options jsonb, p_details text, p_notes text, p_grupo uuid
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  s public.services; p public.professionals; a public.addresses; wh public.working_hours;
  v_price numeric; v_fee numeric := 0; v_km numeric; v_end timestamptz; v_local timestamp; v_id uuid;
  v_mult numeric := 1; v_add numeric := 0;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta para reservar'; end if;
  select * into s from public.services where id = p_service and active;
  if not found then raise exception 'Serviço não encontrado'; end if;
  select * into p from public.professionals where id = s.professional_id and active;
  if not found then raise exception 'Profissional indisponível'; end if;
  if p_starts_at < now() + interval '1 hour' then raise exception 'Escolha um horário com pelo menos 1 hora de antecedência'; end if;

  v_end := p_starts_at + make_interval(mins => s.duration_min);
  v_local := p_starts_at at time zone 'America/Sao_Paulo';
  select * into wh from public.working_hours where professional_id = p.id and weekday = extract(dow from v_local);
  if not found or v_local::time < wh.start_time or (v_end at time zone 'America/Sao_Paulo')::time > wh.end_time
     or (v_end at time zone 'America/Sao_Paulo')::date <> v_local::date then
    raise exception 'Fora do horário de atendimento';
  end if;
  if exists (select 1 from public.time_off t where t.professional_id = p.id and t.starts_at < v_end and t.ends_at > p_starts_at) then
    raise exception 'Horário indisponível';
  end if;

  -- preço: coloração usa o comprimento; unhas somam adicionais
  if s.price_from then
    v_mult := case p_options->>'comp' when 'medio' then 1.3 when 'longo' then 1.6 else 1 end;
  end if;
  if s.category_id = 'unhas' and p_options ? 'add' then
    select coalesce(sum(case x when 'Nail art em 2 unhas' then 10 when 'Nail art em todas' then 35 when 'Pedrarias' then 15 else 0 end), 0)
      into v_add from jsonb_array_elements_text(p_options->'add') x;
  end if;
  v_price := round(s.price * v_mult / 5) * 5 + v_add;

  if p_location = 'casa' then
    if not s.at_home or not p.home_service then raise exception 'Este serviço não é feito em casa'; end if;
    select * into a from public.addresses where id = p_address and user_id = auth.uid();
    if not found then raise exception 'Escolha um endereço'; end if;
    v_km := public.distancia_km(p.neighborhood_id, a.neighborhood_id);
    if v_km > p.travel_radius_km then raise exception 'Seu endereço fica fora da área dela'; end if;
    v_fee := round(p.travel_base + p.travel_per_km * v_km);
  end if;

  insert into public.bookings (client_id, professional_id, service_id, service_name, category_id, starts_at, ends_at,
    location, address_text, neighborhood_id, service_price, travel_fee, deslocamento_cheio, commission, status, details, options, notes, grupo)
  values (auth.uid(), p.id, s.id, s.name, s.category_id, p_starts_at, v_end,
    p_location,
    case when p_location = 'casa' then concat_ws(', ', a.street, nullif(a.number, ''), nullif(a.complement, '')) ||
      ' · ' || (select name from public.neighborhoods where id = a.neighborhood_id) end,
    case when p_location = 'casa' then a.neighborhood_id end,
    v_price, v_fee, v_fee, round(v_price * p.commission_rate, 2),
    case when s.price_from then 'aguardando_valor' else 'aguardando_pagamento' end,
    left(coalesce(p_details, ''), 500), coalesce(p_options, '{}'), left(coalesce(p_notes, ''), 500), p_grupo)
  returning id into v_id;
  return v_id;
exception when exclusion_violation then
  raise exception 'Esse horário acabou de ser reservado. Escolha outro.';
end $$;
revoke execute on function public.criar_reserva_no_grupo(uuid, timestamptz, text, uuid, jsonb, text, text, uuid) from public, anon, authenticated;

-- criar_reserva (um serviço) continua igual para o app
create or replace function public.criar_reserva(
  p_service uuid, p_starts_at timestamptz, p_location text, p_address uuid,
  p_options jsonb default '{}', p_details text default '', p_notes text default ''
) returns uuid
language sql security definer set search_path = public as $$
  select public.criar_reserva_no_grupo(p_service, p_starts_at, p_location, p_address, p_options, p_details, p_notes, null)
$$;

-- deslocamento de um grupo: em casa, o serviço que começa quando outro (ativo) termina não paga deslocamento.
-- Só mexe no que ainda não foi pago; o que já foi pago fica como está.
create or replace function public.recalcular_deslocamento(p_grupo uuid) returns void
language sql security definer set search_path = public as $$
  update public.bookings b set travel_fee = case when exists (
      select 1 from public.bookings o where o.grupo = b.grupo and o.id <> b.id and o.location = 'casa' and o.ends_at = b.starts_at
        and o.address_text is not distinct from b.address_text
        and o.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada'))
    then 0 else b.deslocamento_cheio end
   where b.grupo = p_grupo and b.location = 'casa' and b.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento')
$$;
revoke execute on function public.recalcular_deslocamento(uuid) from public, anon, authenticated;

-- vários serviços de uma vez: tudo ou nada. p_itens = [{service, starts_at, location, address, options, details, notes}, ...]
create or replace function public.criar_reservas(p_itens jsonb) returns uuid[]
language plpgsql security definer set search_path = public as $$
declare
  v_grupo uuid := gen_random_uuid(); v_ids uuid[] := '{}'; v_pro uuid; v_casa uuid; it jsonb; v_n int;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta para reservar'; end if;
  if jsonb_typeof(p_itens) is distinct from 'array' then raise exception 'Escolha os serviços'; end if;
  v_n := jsonb_array_length(p_itens);
  if v_n < 1 then raise exception 'Escolha os serviços'; end if;
  if v_n > 4 then raise exception 'Dá para marcar até 4 serviços de uma vez'; end if;
  if v_n = 1 then v_grupo := null; end if;

  for it in select value from jsonb_array_elements(p_itens) order by (value->>'starts_at')::timestamptz loop
    -- todos com a mesma profissional
    if v_pro is null then select professional_id into v_pro from public.services where id = (it->>'service')::uuid;
    elsif not exists (select 1 from public.services where id = (it->>'service')::uuid and professional_id = v_pro) then
      raise exception 'Os serviços precisam ser com a mesma profissional';
    end if;
    -- em casa, um endereço só
    if it->>'location' = 'casa' then
      if v_casa is null then v_casa := (it->>'address')::uuid;
      elsif v_casa is distinct from (it->>'address')::uuid then raise exception 'Use o mesmo endereço para os serviços em casa'; end if;
    end if;
    v_ids := v_ids || public.criar_reserva_no_grupo((it->>'service')::uuid, (it->>'starts_at')::timestamptz, it->>'location',
      nullif(it->>'address', '')::uuid, coalesce(it->'options', '{}'), coalesce(it->>'details', ''), coalesce(it->>'notes', ''), v_grupo);
  end loop;

  -- seguidos em casa: a profissional já está lá, então o deslocamento fica só no primeiro
  if v_grupo is not null then perform public.recalcular_deslocamento(v_grupo); end if;
  return v_ids;
end $$;
revoke execute on function public.criar_reservas(jsonb) from public, anon;
grant execute on function public.criar_reservas(jsonb) to authenticated;


-- cancelar o serviço que leva o deslocamento quando o seguinte (seguido, em casa) continua:
-- * o seguinte ainda não foi pago: ele passa a levar o deslocamento;
-- * o seguinte já foi pago sem deslocamento: se este estava pago, o deslocamento fica com a profissional (ela ainda vai);
--   se não estava, a cliente precisa cancelar os dois (senão ninguém paga a ida).
create or replace function public.deslocamento_ao_cancelar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.grupo is null or old.location <> 'casa' or old.travel_fee <= 0
     or old.status not in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada')
     or new.status <> 'cancelada_cliente' then return new; end if;
  if not exists (select 1 from public.bookings o where o.grupo = old.grupo and o.id <> old.id and o.location = 'casa'
       and o.starts_at = old.ends_at and o.address_text is not distinct from old.address_text
       and o.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada')) then return new; end if;
  -- o seguinte ainda não pago passa a levar o deslocamento (recalcular_deslocamento, depois); só importa se já foi pago sem ele
  if not exists (select 1 from public.bookings o where o.grupo = old.grupo and o.id <> old.id and o.location = 'casa'
       and o.starts_at = old.ends_at and o.status in ('pagamento_informado','confirmada') and o.travel_fee = 0) then return new; end if;
  if old.status in ('pagamento_informado','confirmada') then
    new.cancel_fee := new.cancel_fee + old.travel_fee; new.refund := greatest(new.refund - old.travel_fee, 0);
  else
    raise exception 'O deslocamento está neste serviço. Para cancelar, cancele também o serviço seguinte.';
  end if;
  return new;
end $$;
revoke execute on function public.deslocamento_ao_cancelar() from public, anon, authenticated;
drop trigger if exists deslocamento_ao_cancelar on public.bookings;
create trigger deslocamento_ao_cancelar before update of status on public.bookings
  for each row execute function public.deslocamento_ao_cancelar();

-- quando um serviço do grupo muda de status ou de horário, o deslocamento dos que faltam pagar é refeito
create or replace function public.deslocamento_do_grupo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.grupo is not null and new.location = 'casa' then perform public.recalcular_deslocamento(new.grupo); end if;
  return null;
end $$;
revoke execute on function public.deslocamento_do_grupo() from public, anon, authenticated;
drop trigger if exists deslocamento_do_grupo on public.bookings;
create trigger deslocamento_do_grupo after update of status, starts_at on public.bookings
  for each row execute function public.deslocamento_do_grupo();
