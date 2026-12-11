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

export type Busy = { start: number; end: number }; // ms
/** Horários de início livres num dia, para um serviço de `dur` minutos. */
export function freeSlots(p: Pro, day: Date, dur: number, busy: Busy[]): { min: number; free: boolean }[] {
  const h = p.hours[day.getDay()];
  if (!h) return [];
  const now = Date.now() + 60 * 60 * 1000; // antecedência mínima de 1h
  const out: { min: number; free: boolean }[] = [];
  const bloq = p.blocked?.[day.getDay()] ?? [];
  for (let m = h[0]; m + dur <= h[1]; m += SLOT_MIN) {
    if (bloq.some((b) => b < m + dur && b + 30 > m)) continue;
    const s = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, m).getTime();
    if (s < now) continue;
    const e = s + dur * 60000;
    out.push({ min: m, free: !busy.some((b) => b.start < e && b.end > s) });
  }
  return out;
}

export const hoursUntil = (iso: string) => (new Date(iso).getTime() - Date.now()) / 36e5;
/** Multa de cancelamento da cliente: grátis com 24h ou mais; depois, 30% do serviço. */
export const cancelFee = (startsAt: string, servicePrice: number) => (hoursUntil(startsAt) >= 24 ? 0 : Math.round(servicePrice * MULTA_TARDIA));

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
