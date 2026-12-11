-- Perfil editável da profissional: foto, descrição, Instagram e 3 a 5 fotos por serviço (Supabase Storage).

alter table public.professionals add column if not exists photo_url text;
alter table public.professionals add column if not exists instagram text not null default '';
alter table public.services add column if not exists description text not null default '';
alter table public.services add column if not exists photos text[] not null default '{}';
do $$ begin
  alter table public.services add constraint services_ate_5_fotos check (cardinality(photos) <= 5);
exception when duplicate_object then null; end $$;

-- A profissional só pode mudar os campos do próprio perfil. Aprovação, selo, nota e comissão ficam com a equipe.
revoke update on public.professionals from authenticated;
grant update (display_name, neighborhood_id, bio, photo_url, instagram, whatsapp, pix_key, pix_name,
  home_service, travel_base, travel_per_km, travel_radius_km, polish_colors) on public.professionals to authenticated;

-- Fotos: pasta pública "fotos", uma subpasta por profissional (fotos/<id da profissional>/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "profissional envia as próprias fotos" on storage.objects;
create policy "profissional envia as próprias fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = public.my_professional_id()::text);
drop policy if exists "profissional troca as próprias fotos" on storage.objects;
create policy "profissional troca as próprias fotos" on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = public.my_professional_id()::text);
drop policy if exists "profissional apaga as próprias fotos" on storage.objects;
create policy "profissional apaga as próprias fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = public.my_professional_id()::text);

-- Limites no banco (o app também limita, mas a API pode ser chamada direto).
do $$ begin
  alter table public.professionals add constraint professionals_textos_curtos check (
    char_length(display_name) <= 60 and char_length(bio) <= 400 and char_length(instagram) <= 40
    and char_length(coalesce(photo_url, '')) <= 300);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.professionals add constraint professionals_deslocamento_positivo check (
    travel_base >= 0 and travel_per_km >= 0 and travel_radius_km >= 0);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.services add constraint services_textos_curtos check (char_length(name) <= 60 and char_length(description) <= 120);
exception when duplicate_object then null; end $$;

-- Foto só vale se estiver na pasta da própria profissional no Storage do projeto
-- (impede link para site de fora, que poderia rastrear quem abre o perfil).
create or replace function public.foto_da_profissional(p_pro uuid, p_url text) returns boolean
language sql immutable set search_path = public as $$
  select p_url ~ ('^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/fotos/' || p_pro::text || '/[A-Za-z0-9._-]+$')
$$;
create or replace function public.conferir_fotos() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_table_name = 'professionals' then
    if new.photo_url is not null and new.photo_url is distinct from old.photo_url
       and not public.foto_da_profissional(new.id, new.photo_url) then
      raise exception 'Foto inválida: envie a foto pelo app';
    end if;
  elsif new.photos is distinct from (case when tg_op = 'UPDATE' then old.photos end) then
    if exists (select 1 from unnest(new.photos) u where not public.foto_da_profissional(new.professional_id, u)) then
      raise exception 'Foto inválida: envie a foto pelo app';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists conferir_fotos on public.professionals;
create trigger conferir_fotos before update of photo_url on public.professionals for each row execute function public.conferir_fotos();
drop trigger if exists conferir_fotos on public.services;
create trigger conferir_fotos before insert or update of photos on public.services for each row execute function public.conferir_fotos();

-- Vitrine: quem não é da equipe só lê as colunas públicas (CNPJ e comissão ficam de fora).
revoke select on public.professionals from anon, authenticated;
grant select (id, user_id, display_name, neighborhood_id, bio, photo_url, instagram, whatsapp, pix_key, pix_name,
  verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count, created_at)
  on public.professionals to anon, authenticated;
