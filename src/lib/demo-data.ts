// Profissionais de exemplo, usadas enquanto o Supabase não está configurado
// (e copiadas em supabase/seed.sql para o banco de teste).
import { CORES } from "./catalog";
import { COLORACAO, RAW_PROS } from "./layout-data";
import type { Pro } from "./types";

export const DEMO_PROS: Pro[] = RAW_PROS.map((r) => ({
  id: "demo-" + r.id,
  name: r.nome,
  neighborhood: r.bairro,
  rating: r.nota,
  ratingCount: r.av,
  verified: true,
  home: r.d ? { base: r.d.base, perKm: r.d.km, radius: r.d.raio } : null,
  hours: [0, 1, 2, 3, 4, 5, 6].map((d) => (r.folga.includes(d) ? null : [r.h[0] * 60, r.h[1] * 60] as [number, number])),
  colors: (r.cores ?? []).map((i) => CORES[i].n),
  whatsapp: null,
  pixKey: "exemplo@theguy.app",
  pixName: r.nome,
  photo: null,
  bio: "",
  instagram: "",
  services: r.s.map((x, i) => ({ id: `demo-${r.id}-${i}`, category: x[0], name: x[1], price: x[2], priceFrom: COLORACAO.includes(x[1]), duration: x[3], atHome: !!x[4], description: "", photos: [] })),
}));
