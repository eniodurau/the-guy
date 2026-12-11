-- Excluir a própria conta (LGPD): apaga dados pessoais, endereços, pedidos e fotos; desliga o perfil de profissional;
-- mantém as reservas antigas sem nome nem endereço (registro financeiro de comissão e repasses).

-- reservas continuam existindo quando a conta da cliente some
alter table public.bookings alter column client_id drop not null;
alter table public.bookings drop constraint if exists bookings_client_id_fkey;
alter table public.bookings add constraint bookings_client_id_fkey foreign key (client_id) references public.profiles on delete set null;

-- a profissional pode listar as próprias fotos (o app apaga a pasta antes de excluir a conta)
drop policy if exists "profissional vê as próprias fotos" on storage.objects;
create policy "profissional vê as próprias fotos" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = public.my_professional_id()::text);

-- Motivo para não poder excluir agora (null = pode). O app pergunta antes de apagar as fotos.
create or replace function public.motivo_para_nao_excluir() returns text
language sql stable security definer set search_path = public as $$
  select case when exists (
    select 1 from public.bookings b
    where (b.client_id = auth.uid() or b.professional_id = (select id from public.professionals where user_id = auth.uid()))
      and b.status in ('aguardando_valor','aguardando_aceite','aguardando_pagamento','pagamento_informado','confirmada'))
  then 'Você tem reservas em andamento. Cancele ou conclua antes de excluir a conta.' end
$$;

create or replace function public.excluir_minha_conta() returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_pro uuid;
begin
  if v_uid is null then raise exception 'Entre na sua conta para excluir'; end if;
  select id into v_pro from public.professionals where user_id = v_uid;

  if public.motivo_para_nao_excluir() is not null then raise exception '%', public.motivo_para_nao_excluir(); end if;

  -- reservas antigas como cliente: tira endereço e observações
  update public.bookings set address_text = null, notes = '', details = '' where client_id = v_uid;

  if v_pro is not null then
    update public.services set active = false, photos = '{}', description = '' where professional_id = v_pro;
    delete from public.working_hours where professional_id = v_pro;
    delete from public.time_off where professional_id = v_pro;
    update public.professionals set user_id = null, active = false, display_name = 'Profissional removida', bio = '',
      photo_url = null, instagram = '', whatsapp = null, pix_key = null, pix_name = null, cnpj = null, polish_colors = '{}'
    where id = v_pro;
  end if;

  delete from public.partner_applications where user_id = v_uid;
  -- apaga a conta de login; perfil e endereços vão junto (on delete cascade)
  delete from auth.users where id = v_uid;
end $$;

revoke execute on function public.excluir_minha_conta(), public.motivo_para_nao_excluir() from public, anon;
grant execute on function public.excluir_minha_conta(), public.motivo_para_nao_excluir() to authenticated;
