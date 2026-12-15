// Regras de negócio do The Guy. As mesmas regras existem no banco (supabase/migrations),
// que é quem decide de verdade; aqui elas servem para mostrar valores antes de reservar.
import { BAIRROS, COMP, ADICIONAIS } from "./catalog";
import type { Pro, Service } from "./types";

export const COMISSAO = 0.15; // sobre o serviço, nunca sobre o deslocamento
export const MULTA_TARDIA = 0.3; // cancelamento com menos de 24h
export const MULTA_NO_SHOW = 0.5; // não comparecimento (15 min de tolerância)
export const SLOT_MIN = 30; // passo da grade de horários

export const brl = (n: number) => "R$ " + n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const kmTxt = (k: number) => k.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " km";
export const ini = (n: string) => n.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
export const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const nota = (n: number) => n.toFixed(1).replace(".", ",");

/** Distância aproximada entre bairros: linha reta × 1,3 (fator de ruas), mínimo 1,5 km. */
export function distKm(a: string, b: string): number | null {
  const A = BAIRROS.find((x) => x.name === a), B = BAIRROS.find((x) => x.name === b);
  if (!A || !B) return null;
  const r = Math.PI / 180;
  const h = Math.sin(((B.lat - A.lat) * r) / 2) ** 2 + Math.cos(A.lat * r) * Math.cos(B.lat * r) * Math.sin(((B.lng - A.lng) * r) / 2) ** 2;
  return Math.max(1.5, Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 1.3 * 10) / 10);
}

export type Fee = { out: true; k: number } | { out: false; k: number; v: number };
/** Taxa de deslocamento = base + R$/km × distância, dentro do raio da profissional. */
export function travelFee(p: Pro, bairro: string | null | undefined): Fee | null {
  if (!p.home || !bairro) return null;
  const k = distKm(p.neighborhood, bairro);
  if (k == null) return null;
  return k > p.home.radius ? { out: true, k } : { out: false, k, v: Math.round(p.home.base + p.home.perKm * k) };
}
export const covers = (p: Pro, bairro: string) => {
  const f = travelFee(p, bairro);
  return !!f && !f.out;
};

export const priceTxt = (s: Service) => (s.priceFrom ? "a partir de " : "") + brl(s.price);
export const colorPrice = (s: Service, comp: string) => Math.round((s.price * (COMP.find((c) => c.k === comp)?.m ?? 1)) / 5) * 5;
export function servicePrice(s: Service, o: { comp?: string | null; add?: string[] }) {
  let v = s.priceFrom ? colorPrice(s, o.comp || "curto") : s.price;
  if (s.category === "unhas") v += ADICIONAIS.filter((a) => o.add?.includes(a[0])).reduce((t, a) => t + a[1], 0);
  return v;
}

// ---------- Agenda ----------
export const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export function next7(): Date[] {
  const n = new Date();
  return [...Array(7)].map((_, i) => new Date(n.getFullYear(), n.getMonth(), n.getDate() + i));
}
export const dayName = (d: Date) => {
  const t = new Date(), a = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - a.getTime()) / 864e5);
  return diff === 0 ? "Hoje" : diff === 1 ? "Amanhã" : d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
};
export const hhmm = (min: number) => String(Math.floor(min / 60)).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0");

export type Busy = { start: number; end: number; casa?: boolean; meu?: boolean }; // ms; casa = atendimento em casa (intervalo maior); meu = outro serviço desta mesma reserva
/** Intervalo entre dois atendimentos da mesma profissional: 10 min no estúdio, 30 min se um deles for em casa (deslocamento). */
export const INTERVALO_ESTUDIO = 10, INTERVALO_CASA = 30;
export const intervalo = (a: boolean, b: boolean) => (a || b ? INTERVALO_CASA : INTERVALO_ESTUDIO);
const teto10 = (m: number) => Math.ceil(m / 10) * 10;
/**
 * Horários de início livres num dia para um serviço de `dur` minutos, já com o intervalo depois de cada atendimento.
 * Ex.: aula de 50 min no estúdio = 08:00, 09:00, 10:00... (50 min + 10 de intervalo). O banco confere as mesmas regras.
 */
export function freeSlots(p: Pro, day: Date, dur: number, busy: Busy[], casa = false): { min: number; free: boolean }[] {
  const h = p.hours[day.getDay()];
  if (!h) return [];
  const d0 = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const toMin = (ms: number) => Math.round((ms - d0) / 60000);
  // ocupado no dia: reservas/folgas (com intervalo) e horários bloqueados (sem intervalo)
  const occ = [
    // outro serviço da mesma reserva, no mesmo lugar, pode ficar colado (a profissional já está ali)
    ...busy.map((b) => { const g = b.meu && !!b.casa === casa ? 0 : intervalo(casa, !!b.casa); return { a: toMin(b.start) - g, z: toMin(b.end) + g, exato: g === 0 }; }),
    ...(p.blocked?.[day.getDay()] ?? []).map((b) => ({ a: b, z: b + 30 })),
  ].filter((o) => o.z > h[0] && o.a < h[1]);
  const agora = toMin(Date.now() + 60 * 60000); // antecedência mínima de 1h
  const out: { min: number; free: boolean }[] = [];
  let m = Math.max(h[0], teto10(agora));
  if (m > h[0] && (m - h[0]) % SLOT_MIN) m = h[0] + Math.ceil((m - h[0]) / SLOT_MIN) * SLOT_MIN; // começa em hora cheia ou meia
  while (m + dur <= h[1]) {
    const c = occ.filter((o) => o.a < m + dur && o.z > m);
    if (!c.length) { out.push({ min: m, free: true }); m += dur + intervalo(casa, false); continue; }
    const z = Math.max(...c.map((o) => o.z));
    m = c.some((o) => "exato" in o && o.exato && o.z === z) ? z : teto10(z); // colado no serviço anterior da mesma reserva
  }
  return out;
}

/** Vários serviços de uma vez: em casa, o serviço que começa quando outro termina não paga deslocamento de novo. */
export const seguido = (x: { start: number; casa: boolean }, todos: { start: number; end: number; casa: boolean }[]) =>
  x.casa && todos.some((o) => o.casa && o.end === x.start);
export const MAX_SERVICOS = 4;

export const hoursUntil = (iso: string) => (new Date(iso).getTime() - Date.now()) / 36e5;
/** Multa de cancelamento da cliente: grátis com 24h ou mais (4h se o horário veio de sugestão aceita); depois, 30% do serviço. */
export const cancelFee = (startsAt: string, servicePrice: number, horarioSugerido = false) =>
  (hoursUntil(startsAt) >= 24 || (horarioSugerido && hoursUntil(startsAt) >= 4) ? 0 : Math.round(servicePrice * MULTA_TARDIA));

// ---------- Pix (BR Code "copia e cola" estático, padrão do Banco Central) ----------
function crc16(s: string) {
  let c = 0xffff;
  for (let i = 0; i < s.length; i++) {
    c ^= s.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) c = c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1;
  }
  return (c & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}
const tlv = (id: string, v: string) => id + String(v.length).padStart(2, "0") + v;
const clean = (t: string, n: number) => norm(t).replace(/[^a-z0-9 ]/gi, "").toUpperCase().slice(0, n) || "THE GUY";
export function pixPayload(key: string, name: string, amount: number, txid: string, city = "CURITIBA") {
  const p =
    tlv("00", "01") +
    tlv("26", tlv("00", "br.gov.bcb.pix") + tlv("01", key.trim())) +
    tlv("52", "0000") + tlv("53", "986") + tlv("54", amount.toFixed(2)) + tlv("58", "BR") +
    tlv("59", clean(name, 25)) + tlv("60", clean(city, 15)) +
    tlv("62", tlv("05", txid.replace(/[^a-zA-Z0-9]/g, "").slice(0, 25) || "***")) + "6304";
  return p + crc16(p);
}

// ---------- chave Pix da profissional ----------
export function cpfValido(v: string) {
  const d = v.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dig = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dig(9) === +d[9] && dig(10) === +d[10];
}
export function cnpjValido(v: string) {
  const d = v.replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const dig = (n: number) => { let s = 0, w = n - 7; for (let i = 0; i < n; i++) { s += +d[i] * w--; if (w < 2) w = 9; } const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dig(12) === +d[12] && dig(13) === +d[13];
}
export type PixTipo = "cpf" | "cnpj" | "celular" | "email" | "aleatoria";
export const PIX_TIPOS: [PixTipo, string][] = [["cpf", "CPF"], ["cnpj", "CNPJ"], ["celular", "Celular"], ["email", "E-mail"], ["aleatoria", "Chave aleatória"]];
/** Descobre o tipo de uma chave já guardada (para abrir o formulário certo). */
export function pixTipo(k: string): PixTipo {
  if (k.includes("@")) return "email";
  if (k.startsWith("+55")) return "celular";
  if (/^\d{14}$/.test(k)) return "cnpj";
  if (/^\d{11}$/.test(k)) return "cpf";
  return "aleatoria";
}
/** Confere e deixa a chave no formato que o Banco Central usa. Devolve a chave pronta ou uma mensagem de erro. */
export function pixNormalizar(tipo: PixTipo, v: string): { ok: true; chave: string } | { ok: false; erro: string } {
  const t = v.trim(), d = t.replace(/\D/g, "");
  if (!t) return { ok: false, erro: "Coloque a chave Pix" };
  if (tipo === "cpf") return cpfValido(d) ? { ok: true, chave: d } : { ok: false, erro: "CPF inválido" };
  if (tipo === "cnpj") return cnpjValido(d) ? { ok: true, chave: d } : { ok: false, erro: "CNPJ inválido" };
  if (tipo === "celular") {
    const n = d.length === 13 && d.startsWith("55") ? d.slice(2) : d;
    return /^\d{2}9\d{8}$/.test(n) ? { ok: true, chave: "+55" + n } : { ok: false, erro: "Celular inválido: use DDD + número, ex. (41) 99999-9999" };
  }
  if (tipo === "email") {
    const e = t.toLowerCase();
    return e.length <= 77 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? { ok: true, chave: e } : { ok: false, erro: "E-mail inválido" };
  }
  const a = t.toLowerCase();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(a) ? { ok: true, chave: a } : { ok: false, erro: "Chave aleatória inválida: copie do app do banco (32 letras e números com tracinhos)" };
}
/** Como a chave aparece na tela (com máscara). */
export function pixMostrar(k: string) {
  const t = pixTipo(k);
  if (t === "cpf") return k.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (t === "cnpj") return k.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  if (t === "celular") return k.replace(/^\+55(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
  return k;
}

// ---------- WhatsApp (link pronto, sem API paga) ----------
export function waLink(phone: string | null | undefined, text: string) {
  const d = (phone || "").replace(/\D/g, "");
  const num = d.length && !d.startsWith("55") ? "55" + d : d;
  return (num ? `https://wa.me/${num}` : "https://wa.me/") + "?text=" + encodeURIComponent(text);
}

export function feeTxt(p: Pro, bairro: string | null | undefined) {
  const f = travelFee(p, bairro);
  if (!p.home) return "não atende a domicílio";
  if (!f) return "deslocamento a partir de " + brl(p.home.base);
  if (f.out) return "não chega ao seu endereço (" + kmTxt(f.k) + ")";
  return "+ " + brl(f.v) + " de deslocamento até você (" + kmTxt(f.k) + ")";
}

/** Valor seguro para background-image (o endereço vai entre aspas). */
export const bgUrl = (u: string) => `url(${JSON.stringify(u)})`;
