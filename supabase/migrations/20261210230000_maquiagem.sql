-- Maquiagem entra; Depilação e Bronzeamento saem por enquanto.
-- As categorias antigas continuam no banco (reservas antigas apontam para elas),
-- só os serviços delas ficam desligados e o app não mostra mais essas áreas.
insert into public.categories (id, name, sort) values ('maquiagem', 'Maquiagem', 5)
on conflict (id) do update set name = excluded.name, sort = excluded.sort;
update public.categories set sort = 90 where id in ('depilacao', 'bronzeamento');
update public.services set active = false where category_id in ('depilacao', 'bronzeamento');
-- profissionais de exemplo que só faziam essas duas áreas
update public.professionals set active = false
where display_name like '% (exemplo)'
  and not exists (select 1 from public.services s where s.professional_id = professionals.id and s.active);
