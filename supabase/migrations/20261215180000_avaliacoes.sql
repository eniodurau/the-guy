-- Avaliações das profissionais
-- 1) Depois do horário, a cliente confirma no app que o serviço foi feito do jeito certo
--    e dá uma nota de 0 a 5 estrelas, com comentário. Se não foi, abre uma reclamação (em análise).
-- 2) A nota da profissional junta as avaliações do Google dela (conferidas pela equipe)
--    com as do app. Sem Google, começa com 5 estrelas e vai mudando com as notas, como no Uber.

-- ============ reservas ============
alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check check (status in (
  'aguardando_valor', 'aguardando_aceite', 'aguardando_pagamento', 'pagamento_informado', 'confirmada',
  'concluida', 'cancelada_cliente', 'cancelada_profissional', 'recusada', 'nao_compareceu',
  'em_analise',   -- a cliente disse que o serviço não foi feito do jeito certo: equipe analisa
  'reembolsada'   -- reclamação aceita pela equipe: a cliente recebe o valor de volta
));

alter table public.bookings drop constraint if exists bookings_rating_check;
alter table public.bookings add constraint bookings_rating_check check (rating between 0 and 5);
alter table public.bookings
  add column if not exists review_comment text check (char_length(review_comment) <= 600),
  add column if not exists reclamacao boolean not null default false,
  -- texto da reclamação: só a equipe lê (pela função reclamacoes()), nem a profissional nem a leitura direta
  add column if not exists reclamacao_texto text check (char_length(reclamacao_texto) <= 600),
  add column if not exists avaliada_em timestamptz,
  add column if not exists reclamacao_resolvida_em timestamptz;

grant select (review_comment, reclamacao, avaliada_em) on public.bookings to authenticated;

-- ============ profissionais: Google ============
alter table public.professionals
  add column if not exists google_place_id text check (char_length(google_place_id) <= 300),
  add column if not exists google_name text check (char_length(google_name) <= 200),
  add column if not exists google_address text check (char_length(google_address) <= 300),
  add column if not exists google_rating numeric(2,1) check (google_rating between 0 and 5),
  add column if not exists google_count int not null default 0 check (google_count >= 0),
  add column if not exists google_status text check (google_status in ('pendente', 'conferido', 'recusado')),
  add column if not exists google_updated_at timestamptz,
  -- o que a vitrine vê: só quando a equipe conferiu (preenchido pelo gatilho google_publico)
  add column if not exists google_place_publico text,
  add column if not exists google_count_publico int not null default 0,
  -- limite de buscas no Google por profissional (cada chamada custa)
  add column if not exists google_buscas int not null default 0,
  add column if not exists google_buscas_em timestamptz;

-- perfil novo começa com 5 estrelas (as de exemplo ficam como estão)
alter table public.professionals alter column rating_avg set default 5.0;
update public.professionals set rating_avg = 5.0 where rating_count = 0;

-- a vitrine mostra quantas avaliações vieram do Google e o link "Ver no Google", só de ficha conferida
grant select (google_count_publico, google_place_publico) on public.professionals to anon, authenticated;

create or replace function public.google_publico() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.google_status = 'conferido' then
    new.google_place_publico := new.google_place_id; new.google_count_publico := coalesce(new.google_count, 0);
  else
    new.google_place_publico := null; new.google_count_publico := 0;
  end if;
  return new;
end $$;
drop trigger if exists google_publico on public.professionals;
create trigger google_publico before insert or update of google_status, google_place_id, google_count on public.professionals
  for each row execute function public.google_publico();
-- google_* só mudam pela função do servidor (avaliacoes-google) e pela equipe: nada de update direto

-- Nota = média de: avaliações do Google conferidas + últimas 500 notas do app.
-- Sem Google conferido, entram 5 notas "5 estrelas" de partida, que vão pesando menos com o tempo.
create or replace function public.recalcular_nota(p_pro uuid) returns void
language plpgsql security definer set search_path = public as $$
declare pr public.professionals; v_soma numeric; v_n int; b_soma numeric; b_n int;
begin
  select * into pr from public.professionals where id = p_pro;
  if not found then return; end if;
  select coalesce(sum(rating), 0), count(*) into v_soma, v_n from (
    select rating from public.bookings where professional_id = p_pro and rating is not null
     order by avaliada_em desc nulls last limit 500) x;
  if pr.google_status = 'conferido' and pr.google_count > 0 and pr.google_rating is not null then
    b_soma := pr.google_rating * pr.google_count; b_n := pr.google_count;
    update public.professionals set rating_avg = round((b_soma + v_soma) / (b_n + v_n), 1), rating_count = b_n + v_n where id = p_pro;
  else
    -- 5 notas de partida, que não contam como avaliações de verdade
    update public.professionals set rating_avg = round((25 + v_soma) / (5 + v_n), 1), rating_count = v_n where id = p_pro;
  end if;
end $$;
revoke execute on function public.recalcular_nota(uuid) from public, anon, authenticated;

-- muda o Google (status, nota ou número) → recalcula
create or replace function public.nota_ao_mudar_google() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.recalcular_nota(new.id);
  return null;
end $$;
drop trigger if exists nota_ao_mudar_google on public.professionals;
create trigger nota_ao_mudar_google after update of google_status, google_rating, google_count on public.professionals
  for each row when (old.google_status is distinct from new.google_status
                  or old.google_rating is distinct from new.google_rating
                  or old.google_count is distinct from new.google_count)
  execute function public.nota_ao_mudar_google();

-- ============ a cliente confirma o serviço e avalia ============
-- p_ok = true: "foi feito do jeito certo" → Realizado. p_ok = false: reclamação → Em análise (comentário obrigatório).
-- Também serve para avaliar uma reserva que a profissional marcou como feita (a cliente não respondeu em 48h).
create or replace function public.avaliar_servico(p_booking uuid, p_ok boolean, p_nota int, p_comentario text default null)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bookings; v_txt text := nullif(btrim(coalesce(p_comentario, '')), '');
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found or b.client_id is distinct from auth.uid() then raise exception 'Reserva não encontrada'; end if;
  if p_nota is null or p_nota not between 0 and 5 then raise exception 'Escolha de 0 a 5 estrelas'; end if;
  if char_length(v_txt) > 600 then raise exception 'Comentário muito longo (até 600 letras)'; end if;
  if b.rating is not null then raise exception 'Você já avaliou este serviço'; end if;

  if b.status = 'confirmada' then
    if b.starts_at > now() then raise exception 'Dá para confirmar depois do horário do serviço'; end if;
  elsif b.status = 'concluida' or (b.status = 'nao_compareceu' and not p_ok) then
    -- a profissional marcou "feito" (cliente não respondeu em 48h) ou "não compareceu": a cliente ainda pode avaliar ou reclamar por 7 dias
    if b.starts_at + interval '7 days' < now() then raise exception 'O prazo para avaliar este serviço acabou (7 dias)'; end if;
  else
    raise exception 'Esta reserva não pode ser avaliada';
  end if;

  -- a profissional não avalia a si mesma com outra conta (mesmo CPF ou celular)
  if exists (select 1 from public.professionals pr join public.profiles pp on pp.id = pr.user_id
               join public.profiles pc on pc.id = auth.uid()
              where pr.id = b.professional_id
                and (pp.id = pc.id
                     or (nullif(regexp_replace(coalesce(pp.cpf, ''), '\D', '', 'g'), '') = nullif(regexp_replace(coalesce(pc.cpf, ''), '\D', '', 'g'), ''))
                     or (nullif(regexp_replace(coalesce(pp.phone, ''), '\D', '', 'g'), '') = nullif(regexp_replace(coalesce(pc.phone, ''), '\D', '', 'g'), '')))) then
    raise exception 'Não é possível avaliar o próprio perfil';
  end if;

  if not p_ok and char_length(coalesce(v_txt, '')) < 10 then raise exception 'Conte o que aconteceu (pelo menos 10 letras)'; end if;

  update public.bookings set
    status = case when p_ok then 'concluida' else 'em_analise' end,
    rating = p_nota, avaliada_em = now(), reclamacao = not p_ok,
    review_comment = case when p_ok then v_txt end,
    reclamacao_texto = case when p_ok then null else v_txt end
   where id = b.id;
  perform public.recalcular_nota(b.professional_id);
end $$;
revoke execute on function public.avaliar_servico(uuid, boolean, int, text) from public, anon;
grant execute on function public.avaliar_servico(uuid, boolean, int, text) to authenticated;

-- ============ acao_reserva: a profissional só marca "feito" se a cliente não responder em 48h ============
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

  elsif p_acao = 'cancelar' and v_cliente and b.starts_at > now() and b.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada') then
    -- depois do horário não se cancela: o caminho é confirmar ou reclamar (avaliar_servico)
    -- 24h ou mais: grátis (4h se o horário veio de sugestão aceita). Menos: profissional fica com 30% do serviço (deslocamento volta)
    v_fee := case when b.starts_at - now() >= interval '24 hours' then 0
                  when b.horario_sugerido and b.starts_at - now() >= interval '4 hours' then 0
                  else round(b.service_price * 0.3) end;
    if b.status not in ('pagamento_informado','confirmada') then v_fee := 0; end if; -- ainda não pagou nada
    update public.bookings set status = 'cancelada_cliente', cancel_fee = v_fee,
      refund = case when b.status in ('pagamento_informado','confirmada') then b.total - v_fee else 0 end
     where id = b.id;

  elsif p_acao in ('cancelar','recusar') and v_pro and b.starts_at > now() and b.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada') then
    update public.bookings set status = case when p_acao = 'recusar' then 'recusada' else 'cancelada_profissional' end,
      cancel_fee = 0, refund = case when b.status in ('pagamento_informado','confirmada') then b.total else 0 end
     where id = b.id;

  elsif p_acao = 'concluir' and v_pro and b.status = 'confirmada' and b.starts_at + interval '48 hours' < now() then
    -- quem confirma é a cliente; a profissional só marca se a cliente não respondeu em 48h
    update public.bookings set status = 'concluida' where id = b.id;

  elsif p_acao = 'nao_compareceu' and v_pro and b.status = 'confirmada' and b.starts_at + interval '15 minutes' < now() then
    -- profissional fica com 50% do serviço e o deslocamento
    v_fee := round(b.service_price * 0.5) + b.travel_fee;
    update public.bookings set status = 'nao_compareceu', cancel_fee = v_fee, refund = b.total - v_fee where id = b.id;

  else
    raise exception 'Ação não permitida';  -- avaliar agora é por avaliar_servico()
  end if;
end $$;

-- ============ perfil público: comentários ============
-- Só elogios (reclamações vão para a equipe), com o primeiro nome da cliente.
create or replace function public.avaliacoes_da_profissional(p_pro uuid)
returns table (nota int, comentario text, cliente text, quando timestamptz, servico text)
language sql stable security definer set search_path = public as $$
  select b.rating, b.review_comment, coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), 'Cliente'), b.avaliada_em, b.service_name
    from public.bookings b
    join public.professionals pr on pr.id = b.professional_id and pr.active
    left join public.profiles p on p.id = b.client_id
   where b.professional_id = p_pro and b.rating is not null and not b.reclamacao and b.review_comment is not null
   order by b.avaliada_em desc
   limit 20;
$$;
revoke execute on function public.avaliacoes_da_profissional(uuid) from public;
grant execute on function public.avaliacoes_da_profissional(uuid) to anon, authenticated;

-- ============ equipe: reclamações e Google ============
create or replace function public.reclamacoes()
returns table (booking uuid, profissional text, cliente text, servico text, quando timestamptz, total numeric,
               nota int, comentario text, status text, avaliada_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Só a equipe do The Guy'; end if;
  return query
    select b.id, pr.display_name, coalesce(p.full_name, 'Conta excluída'), b.service_name, b.starts_at, b.total,
           b.rating, b.reclamacao_texto, b.status, b.avaliada_em
      from public.bookings b
      join public.professionals pr on pr.id = b.professional_id
      left join public.profiles p on p.id = b.client_id
     where b.reclamacao
     order by (b.status = 'em_analise') desc, b.avaliada_em desc
     limit 200;
end $$;

-- liberar = serviço vale (Realizado); reembolsar = a cliente recebe o valor de volta
create or replace function public.resolver_reclamacao(p_booking uuid, p_reembolsar boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Só a equipe do The Guy'; end if;
  update public.bookings set
    status = case when p_reembolsar then 'reembolsada' else 'concluida' end,
    refund = case when p_reembolsar then total else refund end,
    cancel_fee = case when p_reembolsar then 0 else cancel_fee end,
    reclamacao_resolvida_em = now()
   where id = p_booking and status = 'em_analise';
  if not found then raise exception 'Reclamação não encontrada ou já resolvida'; end if;
end $$;

create or replace function public.google_para_conferir()
returns table (professional uuid, profissional text, google_place_id text, google_name text, google_address text,
               google_rating numeric, google_count int, google_status text, google_updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Só a equipe do The Guy'; end if;
  return query
    select id, display_name, pr.google_place_id, pr.google_name, pr.google_address, pr.google_rating, pr.google_count, pr.google_status, pr.google_updated_at
      from public.professionals pr where pr.google_place_id is not null
     order by (pr.google_status = 'pendente') desc, pr.google_updated_at desc;
end $$;

create or replace function public.conferir_google(p_pro uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Só a equipe do The Guy'; end if;
  update public.professionals set google_status = case when p_ok then 'conferido' else 'recusado' end
   where id = p_pro and google_place_id is not null;
  if not found then raise exception 'Profissional sem Google ligado'; end if;
end $$;

-- a própria profissional vê o Google dela (para o painel)
create or replace function public.meu_google()
returns table (google_place_id text, google_name text, google_address text, google_rating numeric, google_count int,
               google_status text, google_updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select google_place_id, google_name, google_address, google_rating, google_count, google_status, google_updated_at
    from public.professionals where id = public.my_professional_id();
$$;

-- a profissional pode desligar o Google dela
create or replace function public.desligar_google() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.professionals set google_place_id = null, google_name = null, google_address = null, google_buscas = 0,
    google_rating = null, google_count = 0, google_status = null, google_updated_at = null
   where id = public.my_professional_id();
end $$;

revoke execute on function public.reclamacoes(), public.resolver_reclamacao(uuid, boolean), public.google_para_conferir(),
  public.conferir_google(uuid, boolean), public.meu_google(), public.desligar_google() from public, anon;
grant execute on function public.reclamacoes(), public.resolver_reclamacao(uuid, boolean), public.google_para_conferir(),
  public.conferir_google(uuid, boolean), public.meu_google(), public.desligar_google() to authenticated;

-- ============ excluir conta (LGPD) ============
-- reclamação aberta segura a exclusão (a equipe precisa falar com as duas)
create or replace function public.motivo_para_nao_excluir() returns text
language sql stable security definer set search_path = public as $$
  select case when exists (
    select 1 from public.bookings b
    where (b.client_id = auth.uid() or b.professional_id = (select id from public.professionals where user_id = auth.uid()))
      and b.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada','em_analise'))
  then 'Você tem reservas em andamento ou reclamação em análise. Resolva antes de excluir a conta.' end
$$;

create or replace function public.excluir_minha_conta() returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_pro uuid;
begin
  if v_uid is null then raise exception 'Entre na sua conta para excluir'; end if;
  select id into v_pro from public.professionals where user_id = v_uid;

  if public.motivo_para_nao_excluir() is not null then raise exception '%', public.motivo_para_nao_excluir(); end if;

  -- reservas antigas como cliente: tira endereço, observações e os textos das avaliações (a nota fica, sem nome)
  update public.bookings set address_text = null, notes = '', details = '', review_comment = null, reclamacao_texto = null where client_id = v_uid;

  if v_pro is not null then
    update public.services set active = false, photos = '{}', description = '' where professional_id = v_pro;
    delete from public.working_hours where professional_id = v_pro;
    delete from public.time_off where professional_id = v_pro;
    update public.professionals set user_id = null, active = false, display_name = 'Profissional removida', bio = '',
      photo_url = null, instagram = '', whatsapp = null, pix_key = null, pix_name = null, cnpj = null, polish_colors = '{}',
      google_place_id = null, google_name = null, google_address = null, google_rating = null, google_count = 0,
      google_status = null, google_updated_at = null
    where id = v_pro;
  end if;

  delete from public.partner_applications where user_id = v_uid;
  -- apaga a conta de login; perfil e endereços vão junto (on delete cascade)
  delete from auth.users where id = v_uid;
end $$;
revoke execute on function public.excluir_minha_conta(), public.motivo_para_nao_excluir() from public, anon;
grant execute on function public.excluir_minha_conta(), public.motivo_para_nao_excluir() to authenticated;

-- quem já tinha notas do app passa para a conta nova (as de exemplo, sem notas, ficam como estão)
do $$ declare r record; begin
  for r in select distinct professional_id from public.bookings where rating is not null loop
    perform public.recalcular_nota(r.professional_id);
  end loop;
end $$;
