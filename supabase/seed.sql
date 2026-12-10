-- Gerado por scripts/gerar-seed.mjs. Profissionais de exemplo para testar.
-- Roda sozinho só no banco local e em branches de teste do Supabase, nunca em produção.
-- Para testar no projeto principal: SQL Editor > cole este arquivo > Run. Para apagar depois:
--   delete from public.professionals where display_name like '% (exemplo)';

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000001', 'Camila R. (exemplo)', (select id from public.neighborhoods where name = 'Batel'), 'exemplo@theguy.app', 'Camila R.', true, true, true, 10, 2, 8, array['Nude rosado', 'Nude bege', 'Vermelho clássico', 'Vinho', 'Rosa chiclete', 'Lilás', 'Azul-marinho', 'Preto', 'Glitter dourado']::text[], 4.9, 87) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000001', 'unhas', 'Mão tradicional', 35, false, 40, true),
  ('00000000-0000-4000-8000-000000000001', 'unhas', 'Pé tradicional', 40, false, 45, true),
  ('00000000-0000-4000-8000-000000000001', 'unhas', 'Francesinha', 45, false, 50, true),
  ('00000000-0000-4000-8000-000000000001', 'unhas', 'Esmaltação em gel', 70, false, 60, true),
  ('00000000-0000-4000-8000-000000000001', 'unhas', 'Alongamento em gel', 160, false, 120, false),
  ('00000000-0000-4000-8000-000000000001', 'unhas', 'Spa dos pés', 60, false, 50, true);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000001', 1, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000001', 2, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000001', 3, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000001', 4, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000001', 5, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000001', 6, '9:00', '19:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000002', 'Studio Nara (exemplo)', (select id from public.neighborhoods where name = 'Centro'), 'exemplo@theguy.app', 'Studio Nara', true, true, false, 0, 0, 0, array['Nude rosado', 'Nude bege', 'Branco', 'Vermelho clássico', 'Vinho', 'Preto']::text[], 4.7, 142) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000002', 'unhas', 'Mão tradicional', 30, false, 40, false),
  ('00000000-0000-4000-8000-000000000002', 'unhas', 'Pé tradicional', 35, false, 45, false),
  ('00000000-0000-4000-8000-000000000002', 'unhas', 'Francesinha', 40, false, 50, false),
  ('00000000-0000-4000-8000-000000000002', 'unhas', 'Alongamento em gel', 150, false, 120, false),
  ('00000000-0000-4000-8000-000000000002', 'unhas', 'Fibra de vidro', 180, false, 120, false),
  ('00000000-0000-4000-8000-000000000002', 'sobrancelha', 'Design', 40, false, 30, false),
  ('00000000-0000-4000-8000-000000000002', 'sobrancelha', 'Design com henna', 55, false, 45, false);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000002', 1, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000002', 2, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000002', 3, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000002', 4, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000002', 5, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000002', 6, '8:00', '20:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000003', 'Patrícia L. (exemplo)', (select id from public.neighborhoods where name = 'Água Verde'), 'exemplo@theguy.app', 'Patrícia L.', true, true, true, 8, 2.5, 7, array['Nude rosado', 'Branco', 'Vermelho clássico', 'Rosa chiclete', 'Lilás', 'Verde-oliva']::text[], 4.8, 56) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000003', 'unhas', 'Mão tradicional', 32, false, 40, true),
  ('00000000-0000-4000-8000-000000000003', 'unhas', 'Pé tradicional', 38, false, 45, true),
  ('00000000-0000-4000-8000-000000000003', 'unhas', 'Esmaltação em gel', 65, false, 60, true),
  ('00000000-0000-4000-8000-000000000003', 'unhas', 'Fibra de vidro', 170, false, 120, false);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000003', 2, '10:00', '19:00'),
  ('00000000-0000-4000-8000-000000000003', 3, '10:00', '19:00'),
  ('00000000-0000-4000-8000-000000000003', 4, '10:00', '19:00'),
  ('00000000-0000-4000-8000-000000000003', 5, '10:00', '19:00'),
  ('00000000-0000-4000-8000-000000000003', 6, '10:00', '19:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000004', 'Juliana M. (exemplo)', (select id from public.neighborhoods where name = 'Batel'), 'exemplo@theguy.app', 'Juliana M.', true, true, false, 0, 0, 0, array[]::text[], 4.9, 64) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000004', 'cilios', 'Fio a fio', 180, false, 120, false),
  ('00000000-0000-4000-8000-000000000004', 'cilios', 'Volume brasileiro', 220, false, 150, false),
  ('00000000-0000-4000-8000-000000000004', 'cilios', 'Volume russo', 260, false, 180, false),
  ('00000000-0000-4000-8000-000000000004', 'cilios', 'Manutenção', 110, false, 90, false),
  ('00000000-0000-4000-8000-000000000004', 'cilios', 'Lash lifting', 140, false, 60, false);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000004', 1, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000004', 2, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000004', 3, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000004', 4, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000004', 5, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000004', 6, '9:00', '18:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000005', 'Bia S. (exemplo)', (select id from public.neighborhoods where name = 'Centro'), 'exemplo@theguy.app', 'Bia S.', true, true, true, 10, 2, 8, array[]::text[], 4.6, 31) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000005', 'cilios', 'Fio a fio', 150, false, 120, true),
  ('00000000-0000-4000-8000-000000000005', 'cilios', 'Volume brasileiro', 190, false, 150, true),
  ('00000000-0000-4000-8000-000000000005', 'cilios', 'Manutenção', 90, false, 90, true),
  ('00000000-0000-4000-8000-000000000005', 'cilios', 'Lash lifting', 120, false, 60, true);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000005', 1, '10:00', '20:00'),
  ('00000000-0000-4000-8000-000000000005', 2, '10:00', '20:00'),
  ('00000000-0000-4000-8000-000000000005', 3, '10:00', '20:00'),
  ('00000000-0000-4000-8000-000000000005', 4, '10:00', '20:00'),
  ('00000000-0000-4000-8000-000000000005', 5, '10:00', '20:00'),
  ('00000000-0000-4000-8000-000000000005', 6, '10:00', '20:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000006', 'Ateliê Luma (exemplo)', (select id from public.neighborhoods where name = 'Bigorrilho'), 'exemplo@theguy.app', 'Ateliê Luma', true, true, false, 0, 0, 0, array[]::text[], 5, 28) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000006', 'cilios', 'Fio a fio', 200, false, 120, false),
  ('00000000-0000-4000-8000-000000000006', 'cilios', 'Volume russo', 280, false, 180, false),
  ('00000000-0000-4000-8000-000000000006', 'sobrancelha', 'Design', 50, false, 30, false),
  ('00000000-0000-4000-8000-000000000006', 'sobrancelha', 'Brow lamination', 130, false, 60, false),
  ('00000000-0000-4000-8000-000000000006', 'sobrancelha', 'Micropigmentação', 650, false, 150, false);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000006', 2, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000006', 3, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000006', 4, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000006', 5, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000006', 6, '9:00', '18:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000007', 'Renata C. (exemplo)', (select id from public.neighborhoods where name = 'Batel'), 'exemplo@theguy.app', 'Renata C.', true, true, false, 0, 0, 0, array[]::text[], 4.8, 203) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000007', 'cabelos', 'Corte feminino', 120, false, 60, false),
  ('00000000-0000-4000-8000-000000000007', 'cabelos', 'Escova', 70, false, 45, false),
  ('00000000-0000-4000-8000-000000000007', 'cabelos', 'Hidratação', 90, false, 60, false),
  ('00000000-0000-4000-8000-000000000007', 'cabelos', 'Penteado', 180, false, 90, false),
  ('00000000-0000-4000-8000-000000000007', 'cabelos', 'Retoque de raiz', 140, true, 90, false),
  ('00000000-0000-4000-8000-000000000007', 'cabelos', 'Coloração completa', 220, true, 120, false),
  ('00000000-0000-4000-8000-000000000007', 'cabelos', 'Tonalização', 150, true, 90, false),
  ('00000000-0000-4000-8000-000000000007', 'cabelos', 'Luzes', 380, true, 180, false),
  ('00000000-0000-4000-8000-000000000007', 'cabelos', 'Mechas e balayage', 520, true, 240, false);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000007', 2, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000007', 3, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000007', 4, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000007', 5, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000007', 6, '9:00', '19:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000008', 'Fernanda O. (exemplo)', (select id from public.neighborhoods where name = 'Centro'), 'exemplo@theguy.app', 'Fernanda O.', true, true, true, 15, 2.5, 10, array[]::text[], 4.7, 48) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000008', 'cabelos', 'Corte feminino', 90, false, 60, true),
  ('00000000-0000-4000-8000-000000000008', 'cabelos', 'Escova', 60, false, 45, true),
  ('00000000-0000-4000-8000-000000000008', 'cabelos', 'Hidratação', 80, false, 60, true),
  ('00000000-0000-4000-8000-000000000008', 'cabelos', 'Penteado', 160, false, 90, true);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000008', 0, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000008', 2, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000008', 3, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000008', 4, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000008', 5, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000008', 6, '8:00', '20:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000009', 'Espaço Aurora (exemplo)', (select id from public.neighborhoods where name = 'Água Verde'), 'exemplo@theguy.app', 'Espaço Aurora', true, true, false, 0, 0, 0, array[]::text[], 4.5, 119) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000009', 'cabelos', 'Corte feminino', 85, false, 60, false),
  ('00000000-0000-4000-8000-000000000009', 'cabelos', 'Escova', 55, false, 45, false),
  ('00000000-0000-4000-8000-000000000009', 'cabelos', 'Retoque de raiz', 110, true, 90, false),
  ('00000000-0000-4000-8000-000000000009', 'cabelos', 'Coloração completa', 180, true, 120, false),
  ('00000000-0000-4000-8000-000000000009', 'cabelos', 'Tonalização', 120, true, 90, false),
  ('00000000-0000-4000-8000-000000000009', 'cabelos', 'Luzes', 300, true, 180, false);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000009', 1, '9:00', '20:00'),
  ('00000000-0000-4000-8000-000000000009', 2, '9:00', '20:00'),
  ('00000000-0000-4000-8000-000000000009', 3, '9:00', '20:00'),
  ('00000000-0000-4000-8000-000000000009', 4, '9:00', '20:00'),
  ('00000000-0000-4000-8000-000000000009', 5, '9:00', '20:00'),
  ('00000000-0000-4000-8000-000000000009', 6, '9:00', '20:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000010', 'Thaís V. (exemplo)', (select id from public.neighborhoods where name = 'Cabral'), 'exemplo@theguy.app', 'Thaís V.', true, true, true, 15, 3, 9, array[]::text[], 4.9, 39) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000010', 'cabelos', 'Retoque de raiz', 120, true, 90, true),
  ('00000000-0000-4000-8000-000000000010', 'cabelos', 'Tonalização', 130, true, 90, true),
  ('00000000-0000-4000-8000-000000000010', 'cabelos', 'Luzes', 360, true, 180, false),
  ('00000000-0000-4000-8000-000000000010', 'cabelos', 'Mechas e balayage', 480, true, 240, false);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000010', 1, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000010', 2, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000010', 3, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000010', 4, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000010', 5, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000010', 6, '9:00', '18:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000011', 'Larissa P. (exemplo)', (select id from public.neighborhoods where name = 'Batel'), 'exemplo@theguy.app', 'Larissa P.', true, true, true, 8, 2, 6, array[]::text[], 4.8, 77) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000011', 'sobrancelha', 'Design', 45, false, 30, true),
  ('00000000-0000-4000-8000-000000000011', 'sobrancelha', 'Design com henna', 60, false, 45, true),
  ('00000000-0000-4000-8000-000000000011', 'sobrancelha', 'Brow lamination', 140, false, 60, true);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000011', 1, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000011', 2, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000011', 3, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000011', 4, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000011', 5, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000011', 6, '9:00', '19:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000012', 'Mari K. (exemplo)', (select id from public.neighborhoods where name = 'Portão'), 'exemplo@theguy.app', 'Mari K.', true, true, true, 10, 2, 7, array['Nude rosado', 'Nude bege', 'Vermelho clássico', 'Rosa chiclete', 'Azul-marinho']::text[], 4.6, 22) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000012', 'unhas', 'Mão tradicional', 28, false, 40, true),
  ('00000000-0000-4000-8000-000000000012', 'unhas', 'Pé tradicional', 32, false, 45, true),
  ('00000000-0000-4000-8000-000000000012', 'unhas', 'Francesinha', 38, false, 50, true),
  ('00000000-0000-4000-8000-000000000012', 'unhas', 'Esmaltação em gel', 60, false, 60, true),
  ('00000000-0000-4000-8000-000000000012', 'cilios', 'Lash lifting', 110, false, 60, true),
  ('00000000-0000-4000-8000-000000000012', 'cilios', 'Fio a fio', 140, false, 120, false);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000012', 1, '9:00', '20:00'),
  ('00000000-0000-4000-8000-000000000012', 2, '9:00', '20:00'),
  ('00000000-0000-4000-8000-000000000012', 3, '9:00', '20:00'),
  ('00000000-0000-4000-8000-000000000012', 4, '9:00', '20:00'),
  ('00000000-0000-4000-8000-000000000012', 5, '9:00', '20:00'),
  ('00000000-0000-4000-8000-000000000012', 6, '9:00', '20:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000013', 'Carol D. (exemplo)', (select id from public.neighborhoods where name = 'Bigorrilho'), 'exemplo@theguy.app', 'Carol D.', true, true, true, 20, 3, 6, array[]::text[], 5, 19) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000013', 'cabelos', 'Corte feminino', 140, false, 60, false),
  ('00000000-0000-4000-8000-000000000013', 'cabelos', 'Escova', 80, false, 45, false),
  ('00000000-0000-4000-8000-000000000013', 'cabelos', 'Hidratação', 100, false, 60, false),
  ('00000000-0000-4000-8000-000000000013', 'cabelos', 'Penteado', 220, false, 90, true);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000013', 2, '10:00', '19:00'),
  ('00000000-0000-4000-8000-000000000013', 3, '10:00', '19:00'),
  ('00000000-0000-4000-8000-000000000013', 4, '10:00', '19:00'),
  ('00000000-0000-4000-8000-000000000013', 5, '10:00', '19:00'),
  ('00000000-0000-4000-8000-000000000013', 6, '10:00', '19:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000015', 'Gabi T. (exemplo)', (select id from public.neighborhoods where name = 'Batel'), 'exemplo@theguy.app', 'Gabi T.', true, true, true, 10, 2, 8, array[]::text[], 4.8, 58) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000015', 'depilacao', 'Perna inteira', 70, false, 50, true),
  ('00000000-0000-4000-8000-000000000015', 'depilacao', 'Meia perna', 45, false, 30, true),
  ('00000000-0000-4000-8000-000000000015', 'depilacao', 'Axila', 25, false, 15, true),
  ('00000000-0000-4000-8000-000000000015', 'depilacao', 'Virilha completa', 60, false, 30, true),
  ('00000000-0000-4000-8000-000000000015', 'depilacao', 'Buço', 20, false, 10, true);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000015', 1, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000015', 2, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000015', 3, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000015', 4, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000015', 5, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000015', 6, '9:00', '19:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000016', 'Espaço Lisa (exemplo)', (select id from public.neighborhoods where name = 'Centro'), 'exemplo@theguy.app', 'Espaço Lisa', true, true, false, 0, 0, 0, array[]::text[], 4.6, 132) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000016', 'depilacao', 'Perna inteira', 60, false, 50, false),
  ('00000000-0000-4000-8000-000000000016', 'depilacao', 'Meia perna', 40, false, 30, false),
  ('00000000-0000-4000-8000-000000000016', 'depilacao', 'Axila', 20, false, 15, false),
  ('00000000-0000-4000-8000-000000000016', 'depilacao', 'Virilha completa', 55, false, 30, false),
  ('00000000-0000-4000-8000-000000000016', 'depilacao', 'Buço', 18, false, 10, false);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000016', 1, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000016', 2, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000016', 3, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000016', 4, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000016', 5, '8:00', '20:00'),
  ('00000000-0000-4000-8000-000000000016', 6, '8:00', '20:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000017', 'Sol de Verão (exemplo)', (select id from public.neighborhoods where name = 'Portão'), 'exemplo@theguy.app', 'Sol de Verão', true, true, false, 0, 0, 0, array[]::text[], 4.7, 91) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000017', 'bronzeamento', 'Bronze na fita', 150, false, 120, false),
  ('00000000-0000-4000-8000-000000000017', 'bronzeamento', 'Bronze a jato', 110, false, 40, false),
  ('00000000-0000-4000-8000-000000000017', 'bronzeamento', 'Manutenção do bronze', 80, false, 40, false);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000017', 1, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000017', 2, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000017', 3, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000017', 4, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000017', 5, '9:00', '19:00'),
  ('00000000-0000-4000-8000-000000000017', 6, '9:00', '19:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000018', 'Lu Bronze (exemplo)', (select id from public.neighborhoods where name = 'Água Verde'), 'exemplo@theguy.app', 'Lu Bronze', true, true, true, 15, 2.5, 9, array[]::text[], 4.9, 44) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000018', 'bronzeamento', 'Bronze a jato', 130, false, 40, true),
  ('00000000-0000-4000-8000-000000000018', 'bronzeamento', 'Manutenção do bronze', 90, false, 40, true);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000018', 2, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000018', 3, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000018', 4, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000018', 5, '9:00', '18:00'),
  ('00000000-0000-4000-8000-000000000018', 6, '9:00', '18:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000019', 'Bruna F. (exemplo)', (select id from public.neighborhoods where name = 'Batel'), 'exemplo@theguy.app', 'Bruna F.', true, true, true, 10, 2, 7, array[]::text[], 4.9, 36) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000019', 'personal', 'Aula funcional', 110, false, 60, true),
  ('00000000-0000-4000-8000-000000000019', 'personal', 'Musculação', 130, false, 60, false),
  ('00000000-0000-4000-8000-000000000019', 'personal', 'Avaliação física', 150, false, 60, true),
  ('00000000-0000-4000-8000-000000000019', 'personal', 'Alongamento e mobilidade', 100, false, 60, true);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000019', 1, '6:00', '21:00'),
  ('00000000-0000-4000-8000-000000000019', 2, '6:00', '21:00'),
  ('00000000-0000-4000-8000-000000000019', 3, '6:00', '21:00'),
  ('00000000-0000-4000-8000-000000000019', 4, '6:00', '21:00'),
  ('00000000-0000-4000-8000-000000000019', 5, '6:00', '21:00'),
  ('00000000-0000-4000-8000-000000000019', 6, '6:00', '21:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000020', 'Rafa M. (exemplo)', (select id from public.neighborhoods where name = 'Centro'), 'exemplo@theguy.app', 'Rafa M.', true, true, true, 12, 2, 8, array[]::text[], 4.7, 27) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000020', 'personal', 'Aula funcional', 95, false, 60, true),
  ('00000000-0000-4000-8000-000000000020', 'personal', 'Avaliação física', 130, false, 60, true),
  ('00000000-0000-4000-8000-000000000020', 'personal', 'Alongamento e mobilidade', 90, false, 60, true);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000020', 1, '6:00', '21:00'),
  ('00000000-0000-4000-8000-000000000020', 2, '6:00', '21:00'),
  ('00000000-0000-4000-8000-000000000020', 3, '6:00', '21:00'),
  ('00000000-0000-4000-8000-000000000020', 4, '6:00', '21:00'),
  ('00000000-0000-4000-8000-000000000020', 5, '6:00', '21:00'),
  ('00000000-0000-4000-8000-000000000020', 6, '6:00', '21:00') on conflict do nothing;

insert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values ('00000000-0000-4000-8000-000000000014', 'Duda A. (exemplo)', (select id from public.neighborhoods where name = 'Centro'), 'exemplo@theguy.app', 'Duda A.', true, true, false, 0, 0, 0, array[]::text[], 4.4, 61) on conflict (id) do nothing;
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values
  ('00000000-0000-4000-8000-000000000014', 'sobrancelha', 'Design', 35, false, 30, false),
  ('00000000-0000-4000-8000-000000000014', 'sobrancelha', 'Design com henna', 50, false, 45, false),
  ('00000000-0000-4000-8000-000000000014', 'sobrancelha', 'Micropigmentação', 550, false, 150, false);
insert into public.working_hours (professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8000-000000000014', 1, '8:00', '19:00'),
  ('00000000-0000-4000-8000-000000000014', 2, '8:00', '19:00'),
  ('00000000-0000-4000-8000-000000000014', 3, '8:00', '19:00'),
  ('00000000-0000-4000-8000-000000000014', 4, '8:00', '19:00'),
  ('00000000-0000-4000-8000-000000000014', 5, '8:00', '19:00'),
  ('00000000-0000-4000-8000-000000000014', 6, '8:00', '19:00') on conflict do nothing;
