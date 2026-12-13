-- Chat interno entre cliente e profissional (substitui o WhatsApp).
-- O chat abre quando a profissional confirma que recebeu o Pix (reserva 'confirmada').
-- Nessa hora o banco manda o endereço completo no chat: o do estúdio (para a cliente)
-- ou o da casa da cliente (para a profissional). Antes disso, cada uma vê só o bairro e a distância.

-- ============ 1) Endereço da casa da cliente fica escondido da profissional até o Pix ============
-- A leitura direta de bookings deixa de trazer address_text; quem precisa usa endereco_reserva().
revoke select on public.bookings from authenticated;
grant select (id, client_id, professional_id, service_id, service_name, category_id, starts_at, ends_at,
  location, neighborhood_id, service_price, travel_fee, total, commission, status, details, options, notes,
  cancel_fee, refund, rating, created_at, horario_sugerido, suggested_starts_at) on public.bookings to authenticated;

-- endereço da casa para uma reserva "em casa": a cliente sempre vê o dela;
-- a profissional só depois de confirmar o Pix (e até 1 dia depois do horário)
create or replace function public.endereco_reserva(p_booking uuid) returns text
language sql stable security definer set search_path = public as $$
  select b.address_text from public.bookings b
   where b.id = p_booking and b.location = 'casa'
     and (b.client_id = auth.uid()
          or (b.professional_id = public.my_professional_id() and b.status in ('confirmada', 'concluida')
              and b.starts_at > now() - interval '1 day'))
$$;
revoke execute on function public.endereco_reserva(uuid) from public, anon;
grant execute on function public.endereco_reserva(uuid) to authenticated;

-- ============ 2) Mensagens ============
create table public.booking_messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings on delete cascade,
  sender text not null check (sender in ('cliente', 'profissional', 'sistema')),
  kind text not null default 'texto' check (kind in ('texto', 'endereco', 'aviso')),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default clock_timestamp()  -- clock: aviso e endereço saem na ordem certa
);
create index on public.booking_messages (booking_id, created_at);
alter table public.booking_messages enable row level security;
-- a mensagem com o endereço some depois do atendimento (1 dia) ou se a reserva for cancelada (LGPD)
create policy "vejo o chat das minhas reservas" on public.booking_messages for select to authenticated using (
  exists (select 1 from public.bookings b where b.id = booking_id
          and (b.client_id = auth.uid() or b.professional_id = public.my_professional_id())
          and (kind <> 'endereco' or (b.status in ('confirmada', 'concluida') and b.starts_at > now() - interval '1 day'))));
-- só leitura direta; mandar mensagem só pela função enviar_mensagem
grant select on public.booking_messages to authenticated;

create or replace function public.enviar_mensagem(p_booking uuid, p_texto text) returns uuid
language plpgsql security definer set search_path = public as $$
declare b public.bookings; v_quem text; v_id uuid; v_texto text := btrim(coalesce(p_texto, ''));
begin
  select * into b from public.bookings where id = p_booking;
  if not found then raise exception 'Reserva não encontrada'; end if;
  if b.client_id = auth.uid() then v_quem := 'cliente';
  elsif b.professional_id = public.my_professional_id() then v_quem := 'profissional';
  else raise exception 'Sem permissão'; end if;
  if b.status <> 'confirmada' then raise exception 'O chat fica aberto só enquanto a reserva está confirmada'; end if;
  if v_texto = '' then raise exception 'Escreva uma mensagem'; end if;
  if char_length(v_texto) > 1000 then raise exception 'Mensagem muito longa (máximo 1000 letras)'; end if;
  -- freio contra excesso: no máximo 30 mensagens por minuto em uma reserva
  if (select count(*) from public.booking_messages where booking_id = b.id and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Muitas mensagens seguidas. Espere um pouco.';
  end if;
  insert into public.booking_messages (booking_id, sender, kind, body) values (b.id, v_quem, 'texto', v_texto)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.enviar_mensagem(uuid, text) from public, anon;
grant execute on function public.enviar_mensagem(uuid, text) to authenticated;

-- ============ 3) Pix confirmado: abre o chat e manda o endereço completo ============
create or replace function public.abrir_chat_reserva() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_end text;
begin
  if new.status = 'confirmada' and old.status is distinct from 'confirmada'
     and not exists (select 1 from public.booking_messages where booking_id = new.id and kind in ('aviso', 'endereco')) then
    insert into public.booking_messages (booking_id, sender, kind, body)
      values (new.id, 'sistema', 'aviso', 'Pix confirmado. A partir de agora vocês conversam por aqui.');
    if new.location = 'estudio' then
      select concat_ws(', ', a.street, a.number, nullif(a.complement, '')) || ' · ' || n.name || ' · CEP ' || a.cep into v_end
        from public.studio_addresses a
        join public.professionals p on p.id = a.professional_id
        join public.neighborhoods n on n.id = p.neighborhood_id
       where a.professional_id = new.professional_id;
      insert into public.booking_messages (booking_id, sender, kind, body) values (new.id, 'profissional', 'endereco',
        coalesce('Endereço do estúdio: ' || v_end, 'O endereço do estúdio ainda não foi cadastrado. Peça aqui no chat.'));
    elsif new.address_text is not null then
      insert into public.booking_messages (booking_id, sender, kind, body)
        values (new.id, 'cliente', 'endereco', 'Meu endereço: ' || new.address_text);
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.abrir_chat_reserva() from public, anon, authenticated;
drop trigger if exists abrir_chat_reserva on public.bookings;
create trigger abrir_chat_reserva after update of status on public.bookings
  for each row execute function public.abrir_chat_reserva();

-- ============ 4) LGPD: conta excluída apaga as conversas ============
-- cliente excluiu a conta (client_id vira null): apaga o chat daquela reserva
create or replace function public.apagar_chat_cliente() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.client_id is null and old.client_id is not null then delete from public.booking_messages where booking_id = new.id; end if;
  return new;
end $$;
revoke execute on function public.apagar_chat_cliente() from public, anon, authenticated;
drop trigger if exists apagar_chat_cliente on public.bookings;
create trigger apagar_chat_cliente after update of client_id on public.bookings
  for each row execute function public.apagar_chat_cliente();

-- profissional excluiu a conta (user_id vira null): apaga as conversas das reservas dela
create or replace function public.apagar_chat_profissional() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is null and old.user_id is not null then
    delete from public.booking_messages m using public.bookings b where b.id = m.booking_id and b.professional_id = new.id;
  end if;
  return new;
end $$;
revoke execute on function public.apagar_chat_profissional() from public, anon, authenticated;
drop trigger if exists apagar_chat_profissional on public.professionals;
create trigger apagar_chat_profissional after update of user_id on public.professionals
  for each row execute function public.apagar_chat_profissional();

-- ============ 5) Sem WhatsApp: celular e CPF deixam de ser lidos por outras pessoas ============
-- WhatsApp da profissional sai da vitrine (o contato agora é pelo chat, depois do Pix).
revoke select on public.professionals from anon, authenticated;
grant select (id, user_id, display_name, neighborhood_id, bio, photo_url, instagram, pix_key, pix_name,
  verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count, created_at)
  on public.professionals to anon, authenticated;

-- Perfis: a profissional continua vendo o nome da cliente, mas não o celular nem o CPF.
-- A própria pessoa lê os dela pela função meu_perfil().
revoke select on public.profiles from authenticated;
grant select (id, full_name, role, created_at) on public.profiles to authenticated;
create or replace function public.meu_perfil() returns table (full_name text, phone text, cpf text, role text)
language sql stable security definer set search_path = public as $$
  select p.full_name, p.phone, p.cpf, p.role from public.profiles p where p.id = auth.uid()
$$;
revoke execute on function public.meu_perfil() from public, anon;
grant execute on function public.meu_perfil() to authenticated;
