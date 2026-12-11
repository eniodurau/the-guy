-- Horário que veio de sugestão da profissional (e a cliente aceitou): cancelamento grátis até 4 horas antes.
-- Depois disso vale a regra normal (30% do serviço com menos de 24h).
alter table public.bookings add column horario_sugerido boolean not null default false;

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
    update public.bookings set starts_at = b.suggested_starts_at, ends_at = b.suggested_starts_at + (b.ends_at - b.starts_at),
      suggested_starts_at = null, horario_sugerido = true where id = b.id;
  else
    update public.bookings set suggested_starts_at = null where id = b.id;
  end if;
end $$;

create or replace function public.acao_reserva(p_booking uuid, p_acao text, p_valor numeric default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  b public.bookings; v_cliente boolean; v_pro boolean; v_fee numeric;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'Reserva não encontrada'; end if;
  v_cliente := b.client_id = auth.uid();
  v_pro := b.professional_id = public.my_professional_id();

  if p_acao = 'informar_pagamento' and v_cliente and b.status = 'aguardando_pagamento' then
    update public.bookings set status = 'pagamento_informado' where id = b.id;

  elsif p_acao = 'confirmar_pagamento' and v_pro and b.status in ('aguardando_pagamento','pagamento_informado') then
    update public.bookings set status = 'confirmada' where id = b.id;

  elsif p_acao = 'confirmar_valor' and v_pro and b.status = 'aguardando_valor' and p_valor is not null and p_valor > 0 then
    -- igual ou menor confirma direto; maior pede o aceite da cliente
    update public.bookings set service_price = p_valor,
      commission = round(p_valor * (select commission_rate from public.professionals where id = b.professional_id), 2),
      status = case when p_valor > b.service_price then 'aguardando_aceite' else 'aguardando_pagamento' end
     where id = b.id;

  elsif p_acao = 'aceitar_valor' and v_cliente and b.status = 'aguardando_aceite' then
    update public.bookings set status = 'aguardando_pagamento' where id = b.id;

  elsif p_acao = 'recusar_valor' and v_cliente and b.status = 'aguardando_aceite' then
    update public.bookings set status = 'cancelada_cliente', cancel_fee = 0, refund = 0 where id = b.id;

  elsif p_acao = 'cancelar' and v_cliente and b.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada') then
    -- 24h ou mais: grátis (4h se o horário veio de sugestão aceita). Menos: profissional fica com 30% do serviço (deslocamento volta)
    -- horário sugerido pela profissional e aceito: grátis até 4h antes
    v_fee := case when b.starts_at - now() >= interval '24 hours' then 0
                  when b.horario_sugerido and b.starts_at - now() >= interval '4 hours' then 0
                  else round(b.service_price * 0.3) end;
    if b.status not in ('pagamento_informado','confirmada') then v_fee := 0; end if; -- ainda não pagou nada
    update public.bookings set status = 'cancelada_cliente', cancel_fee = v_fee,
      refund = case when b.status in ('pagamento_informado','confirmada') then b.total - v_fee else 0 end
     where id = b.id;

  elsif p_acao in ('cancelar','recusar') and v_pro and b.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada') then
    update public.bookings set status = case when p_acao = 'recusar' then 'recusada' else 'cancelada_profissional' end,
      cancel_fee = 0, refund = case when b.status in ('pagamento_informado','confirmada') then b.total else 0 end
     where id = b.id;

  elsif p_acao = 'concluir' and v_pro and b.status = 'confirmada' and b.starts_at < now() then
    update public.bookings set status = 'concluida' where id = b.id;

  elsif p_acao = 'nao_compareceu' and v_pro and b.status = 'confirmada' and b.starts_at + interval '15 minutes' < now() then
    -- profissional fica com 50% do serviço e o deslocamento
    v_fee := round(b.service_price * 0.5) + b.travel_fee;
    update public.bookings set status = 'nao_compareceu', cancel_fee = v_fee, refund = b.total - v_fee where id = b.id;

  elsif p_acao = 'avaliar' and v_cliente and b.status = 'concluida' and p_valor between 1 and 5 and b.rating is null then
    update public.bookings set rating = p_valor::int where id = b.id;
    update public.professionals pr set
      rating_avg = (select round(avg(rating), 1) from public.bookings where professional_id = pr.id and rating is not null),
      rating_count = (select count(*) from public.bookings where professional_id = pr.id and rating is not null)
     where pr.id = b.professional_id;

  else
    raise exception 'Ação não permitida';
  end if;
end $$;
