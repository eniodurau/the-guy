-- The Guy Beleza: estrutura inicial do banco (Supabase / Postgres)
-- Rode no Supabase: SQL Editor > New query > cole este arquivo > Run.
-- Depois rode supabase/seed.sql para criar os bairros e as profissionais de exemplo.

create extension if not exists btree_gist;

-- ============ Tabelas de referência ============
create table public.neighborhoods (
  id serial primary key,
  name text not null unique,
  lat double precision not null,
  lng double precision not null,
  active boolean not null default true
);

create table public.categories (
  id text primary key,
  name text not null,
  sort int not null default 0
);

-- ============ Pessoas ============
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  cpf text not null default '',
  role text not null default 'cliente' check (role in ('cliente', 'profissional', 'admin')),
  created_at timestamptz not null default now()
);

-- cria o perfil automaticamente quando alguém entra pela primeira vez (Google ou e-mail)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  label text not null default 'Casa',
  cep text not null default '',
  street text not null,
  number text not null default '',
  complement text not null default '',
  neighborhood_id int not null references public.neighborhoods,
  created_at timestamptz not null default now()
);

create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles on delete set null,
  display_name text not null,
  neighborhood_id int not null references public.neighborhoods,
  bio text not null default '',
  whatsapp text,
  pix_key text,
  pix_name text,
  cnpj text,
  verified boolean not null default false,
  active boolean not null default false,          -- só aparece na busca depois de aprovada
  home_service boolean not null default false,
  travel_base numeric(8,2) not null default 0,    -- taxa fixa de deslocamento
  travel_per_km numeric(8,2) not null default 0,  -- R$ por km
  travel_radius_km numeric(5,1) not null default 0,
  polish_colors text[] not null default '{}',
  rating_avg numeric(2,1) not null default 0,
  rating_count int not null default 0,
  commission_rate numeric(4,3) not null default 0.15, -- 0.10 para as 20 primeiras por 6 meses
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals on delete cascade,
  category_id text not null references public.categories,
  name text not null,
  price numeric(8,2) not null check (price >= 0),
  price_from boolean not null default false,       -- coloração: "a partir de"
  duration_min int not null check (duration_min between 10 and 600),
  at_home boolean not null default false,
  active boolean not null default true
);

create table public.working_hours (
  professional_id uuid not null references public.professionals on delete cascade,
  weekday int not null check (weekday between 0 and 6),  -- 0 = domingo
  start_time time not null,
  end_time time not null,
  primary key (professional_id, weekday),
  check (end_time > start_time)
);

create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text not null default '',
  check (ends_at > starts_at)
);

-- ============ Reservas ============
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles,
  professional_id uuid not null references public.professionals,
  service_id uuid not null references public.services,
  service_name text not null,
  category_id text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text not null check (location in ('estudio', 'casa')),
  address_text text,
  neighborhood_id int references public.neighborhoods,
  service_price numeric(8,2) not null,
  travel_fee numeric(8,2) not null default 0,
  total numeric(8,2) generated always as (service_price + travel_fee) stored,
  commission numeric(8,2) not null default 0,     -- cobrada da profissional depois (piloto sem split)
  status text not null default 'aguardando_pagamento' check (status in (
    'aguardando_valor',        -- coloração: profissional ainda vai confirmar o valor final
    'aguardando_aceite',       -- valor final ficou maior: cliente aceita ou recusa
    'aguardando_pagamento',    -- cliente precisa fazer o Pix
    'pagamento_informado',     -- cliente disse que pagou; profissional confere
    'confirmada', 'concluida',
    'cancelada_cliente', 'cancelada_profissional', 'recusada', 'nao_compareceu')),
  details text not null default '',
  options jsonb not null default '{}',
  notes text not null default '',
  cancel_fee numeric(8,2) not null default 0,     -- quanto fica com a profissional se cancelar/faltar
  refund numeric(8,2) not null default 0,         -- quanto a profissional deve devolver por Pix
  rating int check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
-- impede duas reservas ativas no mesmo horário da mesma profissional
alter table public.bookings add constraint bookings_sem_conflito exclude using gist (
  professional_id with =, tstzrange(starts_at, ends_at) with &&
) where (status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada'));
create index on public.bookings (client_id, starts_at desc);
create index on public.bookings (professional_id, starts_at);

create table public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles default auth.uid(),
  name text not null,
  category_id text references public.categories,
  neighborhood text not null default '',
  instagram text not null default '',
  whatsapp text not null,
  home_service boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============ Funções auxiliares ============
create function public.my_professional_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.professionals where user_id = auth.uid()
$$;

create function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

-- distância aproximada entre bairros: linha reta × 1,3 (fator de ruas), mínimo 1,5 km
create function public.distancia_km(a int, b int) returns numeric
language sql stable set search_path = public as $$
  select greatest(1.5, round((2 * 6371 * asin(sqrt(
      power(sin(radians(y.lat - x.lat) / 2), 2) +
      cos(radians(x.lat)) * cos(radians(y.lat)) * power(sin(radians(y.lng - x.lng) / 2), 2)
    )) * 1.3)::numeric, 1))
  from public.neighborhoods x, public.neighborhoods y where x.id = a and y.id = b
$$;

-- horários ocupados de uma profissional (sem mostrar quem reservou)
create function public.horarios_ocupados(p_professional uuid, p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.starts_at, b.ends_at from public.bookings b
   where b.professional_id = p_professional and b.starts_at < p_to and b.ends_at > p_from
     and b.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada')
  union all
  select t.starts_at, t.ends_at from public.time_off t
   where t.professional_id = p_professional and t.starts_at < p_to and t.ends_at > p_from
$$;

-- cria a reserva calculando preço e deslocamento no servidor (a cliente não consegue mudar o valor)
create function public.criar_reserva(
  p_service uuid, p_starts_at timestamptz, p_location text, p_address uuid,
  p_options jsonb default '{}', p_details text default '', p_notes text default ''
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
  if s.price_from then  -- coloração: preço pelo comprimento do cabelo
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
    location, address_text, neighborhood_id, service_price, travel_fee, commission, status, details, options, notes)
  values (auth.uid(), p.id, s.id, s.name, s.category_id, p_starts_at, v_end,
    p_location,
    case when p_location = 'casa' then concat_ws(', ', a.street, nullif(a.number, ''), nullif(a.complement, '')) ||
      ' · ' || (select name from public.neighborhoods where id = a.neighborhood_id) end,
    case when p_location = 'casa' then a.neighborhood_id end,
    v_price, v_fee, round(v_price * p.commission_rate, 2),
    case when s.price_from then 'aguardando_valor' else 'aguardando_pagamento' end,
    left(p_details, 500), p_options, left(p_notes, 500))
  returning id into v_id;
  return v_id;
exception when exclusion_violation then
  raise exception 'Esse horário acabou de ser reservado. Escolha outro.';
end $$;

-- ações sobre uma reserva, conferindo quem pode fazer o quê
create function public.acao_reserva(p_booking uuid, p_acao text, p_valor numeric default null) returns void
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
    -- 24h ou mais: grátis. Menos de 24h: profissional fica com 30% do serviço (deslocamento volta)
    v_fee := case when b.starts_at - now() >= interval '24 hours' then 0 else round(b.service_price * 0.3) end;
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

-- ============ Segurança (RLS): cada pessoa só vê e muda o que é dela ============
alter table public.neighborhoods enable row level security;
alter table public.categories enable row level security;
alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
alter table public.professionals enable row level security;
alter table public.services enable row level security;
alter table public.working_hours enable row level security;
alter table public.time_off enable row level security;
alter table public.bookings enable row level security;
alter table public.partner_applications enable row level security;

create policy "bairros públicos" on public.neighborhoods for select using (true);
create policy "categorias públicas" on public.categories for select using (true);

create policy "vejo meu perfil" on public.profiles for select using (id = auth.uid());
create policy "profissional vê clientes das reservas" on public.profiles for select using (
  exists (select 1 from public.bookings b where b.client_id = profiles.id and b.professional_id = public.my_professional_id()));
create policy "edito meu perfil" on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = public.my_role());  -- ninguém muda o próprio papel

create policy "meus endereços" on public.addresses for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "profissionais ativas são públicas" on public.professionals for select using (active or user_id = auth.uid());
create policy "profissional edita o próprio perfil" on public.professionals for update using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "serviços públicos" on public.services for select using (
  active or professional_id = public.my_professional_id());
create policy "profissional cuida dos serviços" on public.services for all
  using (professional_id = public.my_professional_id()) with check (professional_id = public.my_professional_id());

create policy "horários públicos" on public.working_hours for select using (true);
create policy "profissional cuida dos horários" on public.working_hours for all
  using (professional_id = public.my_professional_id()) with check (professional_id = public.my_professional_id());

create policy "profissional cuida das folgas" on public.time_off for all
  using (professional_id = public.my_professional_id()) with check (professional_id = public.my_professional_id());

-- reservas: só leitura direta; criar e mudar só pelas funções acima
create policy "vejo minhas reservas" on public.bookings for select using (
  client_id = auth.uid() or professional_id = public.my_professional_id());

create policy "qualquer pessoa pode se candidatar" on public.partner_applications for insert with check (true);

grant execute on function public.criar_reserva, public.acao_reserva, public.horarios_ocupados, public.distancia_km to authenticated;
grant execute on function public.horarios_ocupados, public.distancia_km to anon;
revoke execute on function public.criar_reserva, public.acao_reserva from anon;
revoke execute on function public.criar_reserva, public.acao_reserva from public;
grant execute on function public.criar_reserva, public.acao_reserva to authenticated;
