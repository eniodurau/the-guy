-- Chave Pix da profissional: formato conferido no banco e leitura só por funções (a cliente vê só na hora de pagar).
-- Pode rodar antes do app novo: só acrescenta. A chave sai da vitrine na migration seguinte (20261215140100).

-- Formatos aceitos (iguais aos de src/lib/rules.ts): CPF ou CNPJ só números, celular +55DDD..., e-mail, chave aleatória.
do $$ begin
  alter table public.professionals add constraint pix_key_formato check (
    pix_key is null or (length(pix_key) <= 77 and pix_key ~ '^(\d{11}|\d{14}|\+55\d{10,11}|[^@\s]+@[^@\s]+\.[^@\s]+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.professionals add constraint pix_name_tamanho check (pix_name is null or length(pix_name) between 2 and 60);
exception when duplicate_object then null; end $$;

-- A própria profissional lê a chave dela (para o painel).
create or replace function public.meu_pix() returns table (pix_key text, pix_name text)
language sql stable security definer set search_path = public as $$
  select p.pix_key, p.pix_name from public.professionals p where p.user_id = auth.uid() limit 1
$$;
revoke execute on function public.meu_pix() from public, anon;
grant execute on function public.meu_pix() to authenticated;

-- A cliente lê a chave só da reserva dela, enquanto o Pix está para ser pago ou conferido. A profissional da reserva também.
create or replace function public.pix_da_reserva(p_booking uuid) returns table (pix_key text, pix_name text)
language sql stable security definer set search_path = public as $$
  select p.pix_key, p.pix_name
    from public.bookings b join public.professionals p on p.id = b.professional_id
   where b.id = p_booking
     and ((b.client_id = auth.uid() and b.status in ('aguardando_pagamento', 'pagamento_informado'))
          or p.user_id = auth.uid())
$$;
revoke execute on function public.pix_da_reserva(uuid) from public, anon;
grant execute on function public.pix_da_reserva(uuid) to authenticated;
