-- Serviços de maquiagem iguais aos do layout: "Make para festa" e "Pele e preparação".
update public.services set name = 'Make para festa' where category_id = 'maquiagem' and name = 'Maquiagem para festa';
insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home)
select p.id, 'maquiagem', 'Pele e preparação', case when p.home_service then 120 else 100 end, false, 45, p.home_service
from public.professionals p
where p.id in ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000022')
  and not exists (select 1 from public.services s where s.professional_id = p.id and s.name = 'Pele e preparação');
