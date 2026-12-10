// Gera supabase/seed.sql com as profissionais de exemplo do layout (src/lib/layout-data.ts).
// Uso: node scripts/gerar-seed.mjs
import fs from "node:fs";
const src = fs.readFileSync(new URL("../src/lib/layout-data.ts", import.meta.url), "utf8");
const json = (name) => JSON.parse(src.match(new RegExp("export const " + name + "[^=]*= (.*?);\\n", "s"))[1]);
const PROS = json("RAW_PROS"), COLORACAO = json("COLORACAO");
const CORES = ["Nude rosado", "Nude bege", "Branco", "Vermelho clássico", "Vinho", "Rosa chiclete", "Lilás", "Azul-marinho", "Verde-oliva", "Preto", "Glitter dourado"];
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
let out = `-- Gerado por scripts/gerar-seed.mjs. Profissionais de exemplo para testar.
-- Roda sozinho só no banco local e em branches de teste do Supabase, nunca em produção.
-- Para testar no projeto principal: SQL Editor > cole este arquivo > Run. Para apagar depois:
--   delete from public.professionals where display_name like '% (exemplo)';
`;
for (const r of PROS) {
  const id = `00000000-0000-4000-8000-${String(r.id).padStart(12, "0")}`;
  out += `\ninsert into public.professionals (id, display_name, neighborhood_id, pix_key, pix_name, verified, active, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count)
values (${q(id)}, ${q(r.nome + " (exemplo)")}, (select id from public.neighborhoods where name = ${q(r.bairro)}), 'exemplo@theguy.app', ${q(r.nome)}, true, true, ${!!r.d}, ${r.d ? r.d.base : 0}, ${r.d ? r.d.km : 0}, ${r.d ? r.d.raio : 0}, array[${(r.cores || []).map((i) => q(CORES[i])).join(", ")}]::text[], ${r.nota}, ${r.av}) on conflict (id) do nothing;\n`;
  out += "insert into public.services (professional_id, category_id, name, price, price_from, duration_min, at_home) values\n" +
    r.s.map((x) => `  (${q(id)}, ${q(x[0])}, ${q(x[1])}, ${x[2]}, ${COLORACAO.includes(x[1])}, ${x[3]}, ${!!x[4]})`).join(",\n") + ";\n";
  const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => !r.folga.includes(d));
  out += "insert into public.working_hours (professional_id, weekday, start_time, end_time) values\n" +
    days.map((d) => `  (${q(id)}, ${d}, '${r.h[0]}:00', '${r.h[1]}:00')`).join(",\n") + " on conflict do nothing;\n";
}
fs.writeFileSync(new URL("../supabase/seed.sql", import.meta.url), out);
console.log("ok supabase/seed.sql:", PROS.length, "profissionais");
