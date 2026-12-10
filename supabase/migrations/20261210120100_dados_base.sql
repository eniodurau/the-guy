-- Dados de referência que o app precisa em produção: categorias e bairros do piloto.
insert into public.categories (id, name, sort) values
  ('cabelos', 'Cabelos', 1),
  ('unhas', 'Manicure e pedicure', 2),
  ('cilios', 'Extensão de cílios', 3),
  ('sobrancelha', 'Sobrancelha', 4),
  ('depilacao', 'Depilação', 5),
  ('bronzeamento', 'Bronzeamento', 6),
  ('personal', 'Personal trainer', 7)
on conflict (id) do update set name = excluded.name, sort = excluded.sort;

-- centro aproximado de cada bairro (para calcular a taxa de deslocamento)
insert into public.neighborhoods (name, lat, lng) values
  ('Centro', -25.4296, -49.2713),
  ('Batel', -25.4417, -49.29),
  ('Água Verde', -25.454, -49.283),
  ('Bigorrilho', -25.433, -49.299),
  ('Cabral', -25.406, -49.258),
  ('Portão', -25.475, -49.295),
  ('Mercês', -25.423, -49.292),
  ('Rebouças', -25.444, -49.264),
  ('São Francisco', -25.423, -49.276),
  ('Alto da XV', -25.427, -49.252)
on conflict (name) do update set lat = excluded.lat, lng = excluded.lng;
