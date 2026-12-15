-- A chave Pix (que pode ser CPF ou celular) deixa de ser lida direto da tabela por qualquer pessoa.
-- Rodar DEPOIS que o app novo estiver no ar (ele lê a chave por meu_pix() e pix_da_reserva()).
revoke select on public.professionals from anon, authenticated;
grant select (id, user_id, display_name, neighborhood_id, bio, photo_url, instagram,
  verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count, created_at)
  on public.professionals to anon, authenticated;
