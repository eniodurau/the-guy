import type { Filters } from "./state";
import type { CategoryId, Pro, Service } from "./types";
import { covers, dayName, hhmm, next7, travelFee } from "./rules";

const PER: Record<Filters["per"], [number, number]> = { qualquer: [0, 1440], manha: [0, 720], tarde: [720, 1080], noite: [1080, 1440] };

/** Primeiro dia/horário em que a profissional atende, dentro do filtro (sem olhar reservas). */
export function nextOpen(p: Pro, f: Filters): { day: Date; min: number } | null {
  const days = next7();
  const idx = f.dia === "qualquer" ? [0, 1, 2, 3, 4, 5, 6] : [f.dia];
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes() + 60;
  for (const i of idx) {
    const h = p.hours[days[i].getDay()];
    if (!h) continue;
    const [a, b] = PER[f.per];
    let s = Math.max(h[0], a);
    if (i === 0) s = Math.max(s, Math.ceil(nowMin / 30) * 30);
    const bloq = p.blocked?.[days[i].getDay()] ?? [];
    while (bloq.includes(s - (s % 30))) s = s - (s % 30) + 30;
    if (s < Math.min(h[1], b)) return { day: days[i], min: s };
  }
  return null;
}
export const openTxt = (o: { day: Date; min: number }) => dayName(o.day) + ", " + hhmm(o.min);

export function regOk(p: Pro, f: Filters) {
  return f.reg === "Todas" || p.neighborhood === f.reg || (p.services.some((x) => x.atHome) && covers(p, f.reg));
}
export function matched(p: Pro, c: CategoryId, f: Filters, bairro?: string | null): Service[] {
  let s = p.services.filter((x) => x.category === c);
  if (f.dom) {
    s = s.filter((x) => x.atHome);
    const fee = travelFee(p, bairro ?? (f.reg !== "Todas" ? f.reg : null));
    if (!p.home || (fee && fee.out)) s = [];
  }
  return s;
}
export function catPros(pros: Pro[], c: CategoryId, f: Filters, bairro?: string | null) {
  return pros.filter((p) => regOk(p, f) && matched(p, c, f, bairro).length && nextOpen(p, f));
}
