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
