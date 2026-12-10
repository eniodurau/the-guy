// Acesso aos dados. Com Supabase configurado, lê e grava no banco (protegido por RLS).
// Sem Supabase (modo demonstração), usa as profissionais de exemplo e guarda tudo no aparelho.
"use client";
import { DEMO, sb } from "./supabase";
import { DEMO_PROS } from "./demo-data";
import { BAIRROS } from "./catalog";
import { servicePrice, travelFee, COMISSAO } from "./rules";
import type { Address, Booking, BookingStatus, NewBooking, Pro, Profile } from "./types";
import type { Busy } from "./rules";

// ---------------- armazenamento local do modo demonstração ----------------
type DemoDB = { profile: Profile; addresses: Address[]; bookings: Booking[]; logged: boolean };
const KEY = "theguy-demo-v1";
function load(): DemoDB {
  const blank: DemoDB = { profile: { name: "Ana Souza", email: "ana@exemplo.com", phone: "", cpf: "", role: "cliente" }, addresses: [], bookings: [], logged: true };
  if (typeof window === "undefined") return blank;
  try { return { ...blank, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return blank; }
}
function save(db: DemoDB) { localStorage.setItem(KEY, JSON.stringify(db)); window.dispatchEvent(new Event("theguy-data")); }
const uid = () => Math.random().toString(36).slice(2, 10);

// ---------------- conta ----------------
export type Me = { id: string; email: string; profile: Profile; proId: string | null } | null;

export async function getMe(): Promise<Me> {
  if (DEMO) { const db = load(); return db.logged ? { id: "demo", email: db.profile.email, profile: db.profile, proId: "demo-1" } : null; }
  const { data: { session } } = await sb().auth.getSession();
  if (!session) return null;
  const u = session.user;
  const [{ data: p }, { data: pro }] = await Promise.all([
    sb().from("profiles").select("full_name, phone, cpf, role").eq("id", u.id).maybeSingle(),
    sb().from("professionals").select("id").eq("user_id", u.id).maybeSingle(),
  ]);
  return {
    id: u.id, email: u.email ?? "",
    profile: { name: p?.full_name || u.user_metadata?.full_name || "", email: u.email ?? "", phone: p?.phone ?? "", cpf: p?.cpf ?? "", role: (p?.role as Profile["role"]) ?? "cliente" },
    proId: pro?.id ?? null,
  };
}
export function onAuthChange(cb: () => void) {
  if (DEMO) { window.addEventListener("theguy-data", cb); return () => window.removeEventListener("theguy-data", cb); }
  const { data } = sb().auth.onAuthStateChange(() => cb());
  return () => data.subscription.unsubscribe();
}
export async function signInGoogle() {
  if (DEMO) { const db = load(); db.logged = true; save(db); return; }
  const { error } = await sb().auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/" } });
  if (error) throw error;
}
export async function signInEmail(email: string) {
  if (DEMO) { const db = load(); db.logged = true; db.profile.email = email; save(db); return; }
  const { error } = await sb().auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + "/" } });
  if (error) throw new Error(authMsg(error.message));
}
/** Confere o código que chegou no e-mail (login sem link, funciona no app instalado). */
export async function verifyEmailCode(email: string, token: string) {
  if (DEMO) return;
  const { error } = await sb().auth.verifyOtp({ email, token, type: "email" });
  if (error) throw new Error(authMsg(error.message));
}
export const GOOGLE_ON = DEMO || process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "1";
function authMsg(m: string) {
  if (/rate|seconds|too many/i.test(m)) return "Muitas tentativas. Espere um minuto e peça um novo código.";
  if (/expired|invalid|token/i.test(m)) return "Código errado ou vencido. Confira ou peça outro.";
  if (/email/i.test(m)) return "Confira o e-mail digitado.";
  return m;
}
export async function signOut() {
  if (DEMO) { const db = load(); db.logged = false; save(db); return; }
  await sb().auth.signOut();
}
export async function saveProfile(p: Pick<Profile, "name" | "phone" | "cpf">) {
  if (DEMO) { const db = load(); db.profile = { ...db.profile, ...p }; save(db); return; }
  const { data: { user } } = await sb().auth.getUser();
  const { error } = await sb().from("profiles").update({ full_name: p.name, phone: p.phone, cpf: p.cpf }).eq("id", user!.id);
  if (error) throw error;
}

// ---------------- vitrine ----------------
let prosCache: Promise<Pro[]> | null = null;
export function getPros(): Promise<Pro[]> {
  if (!prosCache) prosCache = DEMO ? Promise.resolve(DEMO_PROS) : fetchPros();
  return prosCache;
}
async function fetchPros(): Promise<Pro[]> {
  const { data, error } = await sb()
    .from("professionals")
    .select("id, display_name, whatsapp, pix_key, pix_name, verified, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count, neighborhoods(name), services(id, category_id, name, price, price_from, duration_min, at_home, active), working_hours(weekday, start_time, end_time)")
    .eq("active", true);
  if (error) throw error;
  const min = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((r: any) => ({
    id: r.id, name: r.display_name, neighborhood: r.neighborhoods?.name ?? "", rating: Number(r.rating_avg), ratingCount: r.rating_count,
    verified: r.verified, whatsapp: r.whatsapp, pixKey: r.pix_key, pixName: r.pix_name,
    home: r.home_service ? { base: Number(r.travel_base), perKm: Number(r.travel_per_km), radius: Number(r.travel_radius_km) } : null,
    hours: [0, 1, 2, 3, 4, 5, 6].map((d) => { const w = r.working_hours.find((x: any) => x.weekday === d); return w ? [min(w.start_time), min(w.end_time)] as [number, number] : null; }),
    colors: r.polish_colors ?? [],
    services: r.services.filter((s: any) => s.active).map((s: any) => ({ id: s.id, category: s.category_id, name: s.name, price: Number(s.price), priceFrom: s.price_from, duration: s.duration_min, atHome: s.at_home })),
  }));
}

/** Intervalos ocupados (reservas e folgas) entre duas datas. */
export async function getBusy(proId: string, from: Date, to: Date): Promise<Busy[]> {
  if (DEMO) {
    // ocupação de exemplo: alguns horários fixos ocupados + reservas feitas neste aparelho
    const out: Busy[] = [];
    for (let t = from.getTime(); t < to.getTime(); t += 60 * 60000) {
      let h = 7; for (const c of proId + t) h = (h * 31 + c.charCodeAt(0)) % 100003;
      if (h % 100 < 40) out.push({ start: t, end: t + 60 * 60000 });
    }
    for (const b of load().bookings) if (b.proId === proId && ACTIVE.includes(b.status)) {
      const s = new Date(b.startsAt).getTime(); out.push({ start: s, end: s + 60 * 60000 });
    }
    return out;
  }
  const { data, error } = await sb().rpc("horarios_ocupados", { p_professional: proId, p_from: from.toISOString(), p_to: to.toISOString() });
  if (error) throw error;
  return (data ?? []).map((r: { starts_at: string; ends_at: string }) => ({ start: new Date(r.starts_at).getTime(), end: new Date(r.ends_at).getTime() }));
}
export const ACTIVE: BookingStatus[] = ["aguardando_valor", "aguardando_aceite", "aguardando_pagamento", "pagamento_informado", "confirmada"];

// ---------------- endereços ----------------
export async function getAddresses(): Promise<Address[]> {
  if (DEMO) return load().addresses;
  const { data, error } = await sb().from("addresses").select("id, label, cep, street, number, complement, neighborhoods(name)").order("created_at");
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((a: any) => ({ id: a.id, label: a.label, cep: a.cep, street: a.street, number: a.number, complement: a.complement, neighborhood: a.neighborhoods?.name ?? "" }));
}
export async function addAddress(a: Omit<Address, "id">): Promise<string> {
  if (DEMO) { const db = load(); const id = uid(); db.addresses.push({ ...a, id }); save(db); return id; }
  const { data: n } = await sb().from("neighborhoods").select("id").eq("name", a.neighborhood).maybeSingle();
  if (!n) throw new Error("Ainda não atendemos esse bairro");
  const { data, error } = await sb().from("addresses").insert({ label: a.label, cep: a.cep, street: a.street, number: a.number, complement: a.complement, neighborhood_id: n.id }).select("id").single();
  if (error) throw error;
  return data.id;
}
export async function removeAddress(id: string) {
  if (DEMO) { const db = load(); db.addresses = db.addresses.filter((x) => x.id !== id); save(db); return; }
  const { error } = await sb().from("addresses").delete().eq("id", id);
  if (error) throw error;
}

/** Busca rua e bairro pelo CEP (ViaCEP, gratuito). */
export async function lookupCep(cep: string): Promise<{ street: string; neighborhood: string; city: string } | null> {
  const d = cep.replace(/\D/g, "");
  if (d.length !== 8) return null;
  const r = await fetch(`https://viacep.com.br/ws/${d}/json/`).then((x) => x.json()).catch(() => null);
  if (!r || r.erro) return null;
  const nb = BAIRROS.find((b) => b.name.toLowerCase() === String(r.bairro).toLowerCase())?.name ?? r.bairro;
  return { street: r.logradouro, neighborhood: nb, city: r.localidade };
}

// ---------------- reservas ----------------
const SEL = "id, service_name, category_id, starts_at, location, address_text, service_price, travel_fee, total, status, details, notes, cancel_fee, refund, rating, professionals(id, display_name, whatsapp, pix_key, pix_name, neighborhoods(name)), profiles(full_name, phone)";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toBooking = (r: any): Booking => ({
  id: r.id, proId: r.professionals?.id, proName: r.professionals?.display_name ?? "", proNeighborhood: r.professionals?.neighborhoods?.name ?? "",
  proWhatsapp: r.professionals?.whatsapp ?? null, pixKey: r.professionals?.pix_key ?? null, pixName: r.professionals?.pix_name ?? null,
  clientName: r.profiles?.full_name ?? "", clientPhone: r.profiles?.phone ?? "",
  serviceName: r.service_name, category: r.category_id, startsAt: r.starts_at, location: r.location, addressText: r.address_text,
  servicePrice: Number(r.service_price), travelFee: Number(r.travel_fee), total: Number(r.total), status: r.status,
  details: r.details, notes: r.notes, cancelFee: Number(r.cancel_fee), rating: r.rating,
});

export async function createBooking(nb: NewBooking): Promise<string> {
  if (DEMO) {
    const db = load(), p = DEMO_PROS.find((x) => x.id === nb.proId)!, s = p.services.find((x) => x.id === nb.serviceId)!;
    const addr = db.addresses.find((a) => a.id === nb.addressId);
    const sp = servicePrice(s, nb.options as { comp?: string; add?: string[] });
    const f = nb.location === "casa" ? travelFee(p, addr?.neighborhood) : null;
    const fee = f && !f.out ? f.v : 0;
    const id = uid();
    db.bookings.unshift({
      id, proId: p.id, proName: p.name, proNeighborhood: p.neighborhood, proWhatsapp: p.whatsapp, pixKey: p.pixKey, pixName: p.pixName,
      clientName: db.profile.name, clientPhone: db.profile.phone, serviceName: s.name, category: s.category, startsAt: nb.startsAt,
      location: nb.location, addressText: addr ? `${addr.street}, ${addr.number} · ${addr.neighborhood}` : null,
      servicePrice: sp, travelFee: fee, total: sp + fee, status: s.priceFrom ? "aguardando_valor" : "aguardando_pagamento",
      details: nb.details, notes: nb.notes, cancelFee: 0, rating: null,
    });
    save(db);
    return id;
  }
  const { data, error } = await sb().rpc("criar_reserva", {
    p_service: nb.serviceId, p_starts_at: nb.startsAt, p_location: nb.location, p_address: nb.addressId,
    p_options: nb.options, p_details: nb.details, p_notes: nb.notes,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function myBookings(): Promise<Booking[]> {
  if (DEMO) return load().bookings;
  const { data: { user } } = await sb().auth.getUser();
  const { data, error } = await sb().from("bookings").select(SEL).eq("client_id", user!.id).order("starts_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(toBooking);
}
export async function getBooking(id: string): Promise<Booking | null> {
  if (DEMO) return load().bookings.find((b) => b.id === id) ?? null;
  const { data, error } = await sb().from("bookings").select(SEL).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toBooking(data) : null;
}
export async function proBookings(proId: string): Promise<Booking[]> {
  if (DEMO) return load().bookings.filter((b) => b.proId === proId);
  const { data, error } = await sb().from("bookings").select(SEL).eq("professional_id", proId).order("starts_at");
  if (error) throw error;
  return (data ?? []).map(toBooking);
}

export type Acao = "informar_pagamento" | "confirmar_pagamento" | "confirmar_valor" | "aceitar_valor" | "recusar_valor" | "cancelar" | "recusar" | "concluir" | "nao_compareceu" | "avaliar";
/** Muda o estado de uma reserva. No banco, a função acao_reserva confere se a pessoa pode. */
export async function bookingAction(id: string, acao: Acao, valor?: number, quem: "cliente" | "profissional" = "cliente") {
  if (DEMO) {
    const db = load(), b = db.bookings.find((x) => x.id === id);
    if (!b) return;
    const paid = ["pagamento_informado", "confirmada"].includes(b.status);
    const set: Partial<Record<Acao, () => void>> = {
      informar_pagamento: () => { b.status = "pagamento_informado"; },
      confirmar_pagamento: () => { b.status = "confirmada"; },
      confirmar_valor: () => { const v = valor!; b.status = v > b.servicePrice ? "aguardando_aceite" : "aguardando_pagamento"; b.servicePrice = v; b.total = v + b.travelFee; },
      aceitar_valor: () => { b.status = "aguardando_pagamento"; },
      recusar_valor: () => { b.status = "cancelada_cliente"; },
      cancelar: () => {
        if (quem === "profissional") { b.status = "cancelada_profissional"; return; }
        b.cancelFee = paid && (new Date(b.startsAt).getTime() - Date.now()) / 36e5 < 24 ? Math.round(b.servicePrice * 0.3) : 0; b.status = "cancelada_cliente";
      },
      recusar: () => { b.status = "recusada"; },
      concluir: () => { b.status = "concluida"; },
      nao_compareceu: () => { b.status = "nao_compareceu"; b.cancelFee = Math.round(b.servicePrice * 0.5) + b.travelFee; },
      avaliar: () => { b.rating = valor ?? null; },
    };
    set[acao]?.(); save(db); return;
  }
  const { error } = await sb().rpc("acao_reserva", { p_booking: id, p_acao: acao, p_valor: valor ?? null });
  if (error) throw new Error(error.message);
}

// ---------------- parceiras ----------------
export async function sendPartnerApplication(a: { name: string; category: string; neighborhood: string; instagram: string; whatsapp: string; home: boolean }) {
  if (DEMO) return;
  const { error } = await sb().from("partner_applications").insert({ name: a.name, category_id: a.category, neighborhood: a.neighborhood, instagram: a.instagram, whatsapp: a.whatsapp, home_service: a.home });
  if (error) throw error;
}

export const commissionOf = (servicePrice: number) => Math.round(servicePrice * COMISSAO * 100) / 100;
