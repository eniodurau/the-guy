// Acesso aos dados. Com Supabase configurado, lê e grava no banco (protegido por RLS).
// Sem Supabase (modo demonstração), usa as profissionais de exemplo e guarda tudo no aparelho.
"use client";
import { DEMO, sb } from "./supabase";
import { DEMO_PROS } from "./demo-data";
import { BAIRROS } from "./catalog";
import { cancelFee, seguido, servicePrice, travelFee, COMISSAO } from "./rules";
import type { Address, Booking, BookingStatus, ChatMsg, GoogleFicha, MeuGoogle, NewBooking, Pro, Profile, Review, Service } from "./types";
import type { Busy } from "./rules";

// ---------------- armazenamento local do modo demonstração ----------------
type DemoDB = { profile: Profile; addresses: Address[]; bookings: Booking[]; logged: boolean };
const KEY = "theguy-demo-v1";
const VISTO_KEY = "theguy-chat-visto"; // mensagens do chat já vistas (balão da tela inicial)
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
    sb().rpc("meu_perfil").maybeSingle<{ full_name: string; phone: string; cpf: string; role: string }>(), // celular e CPF: só a própria pessoa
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
  localStorage.removeItem(VISTO_KEY);
  if (DEMO) { const db = load(); db.logged = false; save(db); return; }
  await sb().auth.signOut();
}
/** Exclui a conta de vez (LGPD). Antes apaga as fotos da profissional no Storage. */
export async function deleteMyAccount(proId: string | null) {
  if (DEMO) { for (const k of [KEY, "theguy-meupro-v1", "theguy-pedidos-v1", "theguy-addr", "theguy-cadastro"]) localStorage.removeItem(k); window.dispatchEvent(new Event("theguy-data")); return; }
  const { data: motivo, error: e0 } = await sb().rpc("motivo_para_nao_excluir");
  if (e0) throw new Error(e0.message);
  if (motivo) throw new Error(String(motivo));
  if (proId) { // fotos primeiro: depois da exclusão ninguém mais tem permissão nessa pasta
    const { data, error: e1 } = await sb().storage.from("fotos").list(proId, { limit: 1000 });
    if (e1) throw new Error("Não consegui apagar suas fotos. Tente de novo.");
    const paths = (data ?? []).map((f) => `${proId}/${f.name}`);
    if (paths.length) { const { error: e2 } = await sb().storage.from("fotos").remove(paths); if (e2) throw new Error("Não consegui apagar suas fotos. Tente de novo."); }
  }
  const { error } = await sb().rpc("excluir_minha_conta");
  if (error) throw new Error(error.message);
  for (const k of ["theguy-addr", "theguy-cadastro", "theguy-next", VISTO_KEY]) { localStorage.removeItem(k); sessionStorage.removeItem(k); }
  await sb().auth.signOut().catch(() => null);
  refreshPros();
}
export async function saveProfile(p: Pick<Profile, "name" | "phone" | "cpf">) {
  if (DEMO) { const db = load(); db.profile = { ...db.profile, ...p }; save(db); return; }
  const { data: { user } } = await sb().auth.getUser();
  const { error } = await sb().from("profiles").update({ full_name: p.name, phone: p.phone, cpf: p.cpf }).eq("id", user!.id);
  if (error) throw error;
}

// ---------------- vitrine ----------------
/** Mínimo e máximo de fotos por serviço. Com menos do mínimo, o serviço não aparece para as clientes. */
export const FOTOS_MIN = 3, FOTOS_MAX = 5;
/** Profissionais de exemplo (seed e modo demonstração) não precisam de fotos para aparecer. */
export const isExample = (proId: string) => proId.startsWith("demo-") || proId.startsWith("00000000-0000-4000-8000-");
/** Serviço visível para as clientes: ativo e com fotos suficientes. */
export const isPublished = (proId: string, s: Service) => s.active !== false && (isExample(proId) || s.photos.length >= FOTOS_MIN);

let prosCache: Promise<Pro[]> | null = null;
export function getPros(): Promise<Pro[]> {
  if (!prosCache) prosCache = (DEMO ? Promise.resolve(DEMO_PROS.map((p) => (p.id === DEMO_ME ? demoMine() : p))) : fetchPros())
    .then((list) => list.map((p) => ({ ...p, services: p.services.filter((s) => isPublished(p.id, s)) })).filter((p) => p.services.length > 0));
  return prosCache;
}
export function refreshPros() { prosCache = null; window.dispatchEvent(new Event("theguy-pros")); }
async function fetchPros(): Promise<Pro[]> {
  const { data, error } = await sb()
    .from("professionals")
    .select(PRO_SEL)
    .eq("active", true);
  if (error) throw error;
  return (data ?? []).map(toPro);
}
const PRO_SEL = "id, display_name, bio, photo_url, instagram, verified, home_service, travel_base, travel_per_km, travel_radius_km, polish_colors, rating_avg, rating_count, google_count_publico, google_place_publico, neighborhoods(name), services(id, category_id, name, description, photos, price, price_from, duration_min, at_home, active), working_hours(weekday, start_time, end_time, blocked_slots)";
const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toPro = (r: any): Pro => ({
  id: r.id, name: r.display_name, neighborhood: r.neighborhoods?.name ?? "", rating: Number(r.rating_avg), ratingCount: r.rating_count,
  googleCount: r.google_count_publico ?? 0, googlePlaceId: r.google_place_publico ?? null,
  verified: r.verified, whatsapp: null, pixKey: null, pixName: null, // a chave vem por meu_pix() / pix_da_reserva()
  photo: r.photo_url ?? null, bio: r.bio ?? "", instagram: r.instagram ?? "",
  home: r.home_service ? { base: Number(r.travel_base), perKm: Number(r.travel_per_km), radius: Number(r.travel_radius_km) } : null,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  hours: [0, 1, 2, 3, 4, 5, 6].map((d) => { const w = r.working_hours.find((x: any) => x.weekday === d); return w ? [toMin(w.start_time), toMin(w.end_time)] as [number, number] : null; }),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  blocked: [0, 1, 2, 3, 4, 5, 6].map((d) => (r.working_hours.find((x: any) => x.weekday === d)?.blocked_slots ?? []) as number[]),
  colors: r.polish_colors ?? [],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  services: r.services.map((s: any) => ({ id: s.id, category: s.category_id, name: s.name, description: s.description ?? "", photos: s.photos ?? [], price: Number(s.price), priceFrom: s.price_from, duration: s.duration_min, atHome: s.at_home, active: s.active })),
});

// ---------------- perfil da profissional (painel) ----------------
const DEMO_ME = "demo-1";
const MINE_KEY = "theguy-meupro-v1";
function demoMine(): Pro {
  const base = DEMO_PROS.find((p) => p.id === DEMO_ME)!;
  try { return { ...base, ...JSON.parse(localStorage.getItem(MINE_KEY) || "{}") }; } catch { return base; }
}
/** O perfil da própria profissional, com todos os serviços (inclusive os que ainda não aparecem). */
export async function getMyPro(proId: string): Promise<Pro> {
  if (DEMO) return demoMine();
  const [{ data, error }, pix] = await Promise.all([
    sb().from("professionals").select(PRO_SEL).eq("id", proId).single(),
    sb().rpc("meu_pix"),
  ]);
  if (error) throw error;
  if (pix.error) throw new Error("Não foi possível ler sua chave Pix. Tente de novo.");
  const k = (pix.data as { pix_key: string | null; pix_name: string | null }[] | null)?.[0];
  return { ...toPro(data), pixKey: k?.pix_key ?? null, pixName: k?.pix_name ?? null };
}
/** Chave Pix onde a profissional recebe (já conferida com pixNormalizar). Nome = titular da conta. */
export async function saveMyPix(proId: string, chave: string | null, nome: string | null) {
  if (DEMO) {
    localStorage.setItem(MINE_KEY, JSON.stringify({ ...demoMine(), pixKey: chave, pixName: nome }));
    return refreshPros();
  }
  const { data, error } = await sb().from("professionals").update({ pix_key: chave, pix_name: nome }).eq("id", proId).select("id");
  if (error) throw new Error(error.message.includes("pix_key_formato") ? "Chave Pix em formato inválido" : error.message);
  if (!data?.length) throw new Error("Não foi possível salvar a chave Pix");
}
export type ProEdit = Pick<Pro, "name" | "neighborhood" | "bio" | "photo" | "instagram"> & { homeService: boolean };
export async function saveMyPro(proId: string, e: ProEdit) {
  if (DEMO) {
    const cur = demoMine();
    const home = e.homeService ? cur.home ?? { base: 15, perKm: 2, radius: 8 } : null;
    localStorage.setItem(MINE_KEY, JSON.stringify({ ...cur, name: e.name, neighborhood: e.neighborhood, bio: e.bio, photo: e.photo, instagram: e.instagram, home }));
    return refreshPros();
  }
  const { data: n } = await sb().from("neighborhoods").select("id").eq("name", e.neighborhood).maybeSingle();
  if (!n) throw new Error("Bairro não encontrado");
  const { data: antes } = await sb().from("professionals").select("photo_url").eq("id", proId).single();
  const { error } = await sb().from("professionals").update({
    display_name: e.name, neighborhood_id: n.id, bio: e.bio, photo_url: e.photo, instagram: e.instagram, home_service: e.homeService,
  }).eq("id", proId);
  if (error) throw new Error(error.message);
  if (antes?.photo_url && antes.photo_url !== e.photo) await apagarFotos([antes.photo_url]);
  refreshPros();
}
/** Horário semanal de atendimento (índice = dia da semana, 0 = domingo; minutos desde 0h). Sem horário a profissional não aparece nas buscas. */
export async function saveHours(proId: string, hours: ([number, number] | null)[], blocked: number[][]) {
  if (hours.some((h) => h && !(h[1] > h[0]))) throw new Error("O fim precisa ser depois do começo");
  // só guarda bloqueios dentro do horário do dia
  blocked = blocked.map((b, d) => { const h = hours[d]; return h ? [...new Set(b)].filter((m) => m >= h[0] && m + 30 <= h[1]).sort((x, y) => x - y) : []; });
  if (DEMO) {
    localStorage.setItem(MINE_KEY, JSON.stringify({ ...demoMine(), hours, blocked }));
    return refreshPros();
  }
  const t = (m: number) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  const rows = hours.flatMap((h, d) => (h ? [{ professional_id: proId, weekday: d, start_time: t(h[0]), end_time: t(h[1]), blocked_slots: blocked[d] }] : []));
  const fechados = hours.flatMap((h, d) => (h ? [] : [d]));
  if (rows.length) {
    const { error } = await sb().from("working_hours").upsert(rows, { onConflict: "professional_id,weekday" });
    if (error) throw new Error(error.message);
  }
  if (fechados.length) {
    const { error } = await sb().from("working_hours").delete().eq("professional_id", proId).in("weekday", fechados);
    if (error) throw new Error(error.message);
  }
  refreshPros();
}
/** Apaga do Storage fotos que saíram do perfil (LGPD: não deixar foto pública esquecida). */
async function apagarFotos(urls: string[]) {
  const paths = urls.map((u) => u.split("/storage/v1/object/public/fotos/")[1]).filter(Boolean);
  if (paths.length) await sb().storage.from("fotos").remove(paths).catch(() => null);
}
export async function saveService(proId: string, s: Service): Promise<string> {
  if (s.photos.length > FOTOS_MAX) throw new Error(`No máximo ${FOTOS_MAX} fotos`);
  if (DEMO) {
    const cur = demoMine(); const id = s.id || "demo-1-" + uid();
    const services = s.id ? cur.services.map((x) => (x.id === s.id ? s : x)) : [...cur.services, { ...s, id }];
    localStorage.setItem(MINE_KEY, JSON.stringify({ ...cur, services }));
    refreshPros(); return id;
  }
  const antes = s.id ? (await sb().from("services").select("photos").eq("id", s.id).single()).data?.photos as string[] | undefined : undefined;
  const row = { professional_id: proId, category_id: s.category, name: s.name, description: s.description, photos: s.photos, price: s.price, price_from: s.priceFrom, duration_min: s.duration, at_home: s.atHome };
  const q = s.id ? sb().from("services").update(row).eq("id", s.id).select("id").single() : sb().from("services").insert(row).select("id").single();
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  if (antes) await apagarFotos(antes.filter((u) => !s.photos.includes(u)));
  refreshPros();
  return data.id;
}
/** Tira o serviço do perfil. Ele continua no banco (pausado) porque reservas antigas apontam para ele. */
export async function removeService(proId: string, id: string) {
  if (DEMO) { const cur = demoMine(); localStorage.setItem(MINE_KEY, JSON.stringify({ ...cur, services: cur.services.filter((x) => x.id !== id) })); return refreshPros(); }
  const { error } = await sb().from("services").update({ active: false }).eq("id", id).eq("professional_id", proId);
  if (error) throw new Error(error.message);
  refreshPros();
}
/** Diminui a foto no aparelho (até 1600 px, JPEG) e envia para o Storage. Devolve o endereço público. */
export async function uploadPhoto(proId: string, file: File, lado = 1600): Promise<string> {
  const blob = await shrink(file, lado);
  if (DEMO) return await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(blob); });
  const path = `${proId}/${Date.now()}-${uid()}.jpg`;
  const { error } = await sb().storage.from("fotos").upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return sb().storage.from("fotos").getPublicUrl(path).data.publicUrl;
}
async function shrink(file: File, lado: number): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => { throw new Error("Não consegui abrir essa foto. Tente uma JPG ou PNG."); });
  const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Falha ao preparar a foto"))), "image/jpeg", 0.82));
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
  return (data ?? []).map((r: { starts_at: string; ends_at: string; em_casa?: boolean }) => ({ start: new Date(r.starts_at).getTime(), end: new Date(r.ends_at).getTime(), casa: !!r.em_casa }));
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

// ---------------- endereço do estúdio ----------------
export type StudioAddress = { cep: string; street: string; number: string; complement: string };
const STUDIO_KEY = "theguy-estudio-v1";
/** Endereço completo do estúdio da própria profissional (null se ainda não colocou). */
export async function getStudioAddress(proId: string): Promise<StudioAddress | null> {
  if (DEMO) { try { return JSON.parse(localStorage.getItem(STUDIO_KEY) || "null"); } catch { return null; } }
  const { data, error } = await sb().from("studio_addresses").select("cep, street, number, complement").eq("professional_id", proId).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
export async function saveStudioAddress(proId: string, a: StudioAddress) {
  if (!/^\d{5}-?\d{3}$/.test(a.cep)) throw new Error("CEP do estúdio inválido");
  if (!a.street.trim() || !a.number.trim()) throw new Error("Preencha a rua e o número do estúdio");
  const v = { cep: a.cep, street: a.street.trim(), number: a.number.trim(), complement: a.complement.trim() };
  if (DEMO) { localStorage.setItem(STUDIO_KEY, JSON.stringify(v)); return; }
  const { error } = await sb().from("studio_addresses").upsert({ professional_id: proId, ...v });
  if (error) throw new Error(error.message);
}
/** Endereço do estúdio de uma reserva: o banco só devolve para a cliente com reserva confirmada (ou para a profissional). */
export async function getBookingStudioAddress(bookingId: string): Promise<string | null> {
  if (DEMO) {
    const a = await getStudioAddress(DEMO_ME);
    return a ? [a.street, a.number, a.complement].filter(Boolean).join(", ") + " · CEP " + a.cep : null;
  }
  const { data, error } = await sb().rpc("endereco_estudio", { p_booking: bookingId });
  if (error) return null;
  return (data as string | null) ?? null;
}

// ---------------- reservas ----------------
// sem address_text: o endereço da casa vem por endereco_reserva() (a profissional só recebe depois do Pix)
const SEL = "id, service_name, category_id, starts_at, suggested_starts_at, horario_sugerido, location, service_price, travel_fee, total, status, details, notes, cancel_fee, refund, rating, review_comment, reclamacao, grupo, bairro:neighborhoods(name), professionals(id, display_name, neighborhoods(name)), profiles(full_name)";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toBooking = (r: any): Booking => ({
  id: r.id, proId: r.professionals?.id, proName: r.professionals?.display_name ?? "Profissional removida", proNeighborhood: r.professionals?.neighborhoods?.name ?? "",
  pixKey: null, pixName: null, // por getBookingPix()
  clientName: r.profiles?.full_name ?? "",
  serviceName: r.service_name, category: r.category_id, startsAt: r.starts_at, suggestedStartsAt: r.suggested_starts_at ?? null, fromSuggestion: !!r.horario_sugerido, location: r.location, addressText: null, neighborhood: r.bairro?.name ?? null,
  servicePrice: Number(r.service_price), travelFee: Number(r.travel_fee), total: Number(r.total), status: r.status,
  details: r.details, notes: r.notes, cancelFee: Number(r.cancel_fee), rating: r.rating, reviewComment: r.review_comment ?? null, reclamacao: !!r.reclamacao, grupo: r.grupo ?? null,
});

export async function createBooking(nb: NewBooking): Promise<string> {
  if (DEMO) {
    const db = load(), p = (nb.proId === DEMO_ME ? demoMine() : DEMO_PROS.find((x) => x.id === nb.proId))!, s = p.services.find((x) => x.id === nb.serviceId)!;
    const addr = db.addresses.find((a) => a.id === nb.addressId);
    const sp = servicePrice(s, nb.options as { comp?: string; add?: string[] });
    const f = nb.location === "casa" ? travelFee(p, addr?.neighborhood) : null;
    const fee = f && !f.out ? f.v : 0;
    const id = uid();
    db.bookings.unshift({
      id, proId: p.id, proName: p.name, proNeighborhood: p.neighborhood, pixKey: p.pixKey, pixName: p.pixName,
      clientName: db.profile.name, serviceName: s.name, category: s.category, startsAt: nb.startsAt,
      location: nb.location, addressText: addr ? `${addr.street}, ${addr.number} · ${addr.neighborhood}` : null, neighborhood: addr?.neighborhood ?? null,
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

/** Vários serviços com a mesma profissional de uma vez (tudo ou nada). Seguidos em casa pagam o deslocamento uma vez só. */
export async function createBookings(items: NewBooking[]): Promise<string[]> {
  if (items.length === 1) return [await createBooking(items[0])];
  if (DEMO) {
    const ids: string[] = [];
    for (const nb of items) ids.push(await createBooking(nb));
    const db = load(), grupo = uid(), mine = db.bookings.filter((b) => ids.includes(b.id));
    const dur = (b: Booking) => { const p = DEMO_PROS.find((x) => x.id === b.proId) ?? demoMine(); return p.services.find((s) => s.name === b.serviceName)?.duration ?? 60; };
    const t = mine.map((b) => ({ b, start: new Date(b.startsAt).getTime(), end: new Date(b.startsAt).getTime() + dur(b) * 60000, casa: b.location === "casa" }));
    for (const x of t) { x.b.grupo = grupo; if (seguido(x, t)) { x.b.travelFee = 0; x.b.total = x.b.servicePrice; } }
    save(db);
    return t.sort((a, z) => a.start - z.start).map((x) => x.b.id);
  }
  const { data, error } = await sb().rpc("criar_reservas", {
    p_itens: items.map((nb) => ({ service: nb.serviceId, starts_at: nb.startsAt, location: nb.location, address: nb.addressId, options: nb.options, details: nb.details, notes: nb.notes })),
  });
  if (error) throw new Error(error.message);
  return data as string[];
}
/** As outras reservas feitas junto com esta (mesmo grupo). */
export async function groupBookings(grupo: string): Promise<Booking[]> {
  if (DEMO) return load().bookings.filter((b) => b.grupo === grupo).sort((a, z) => a.startsAt.localeCompare(z.startsAt));
  const { data, error } = await sb().from("bookings").select(SEL).eq("grupo", grupo).order("starts_at");
  if (error) throw error;
  return (data ?? []).map(toBooking);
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

// ---------------- chat da reserva ----------------
// Abre quando a profissional confirma o Pix. O banco manda o endereço completo como primeira mensagem.
const CHAT_KEY = "theguy-chat-v1";
type DemoChat = Record<string, ChatMsg[]>;
const loadChat = (): DemoChat => { try { return JSON.parse(localStorage.getItem(CHAT_KEY) || "{}"); } catch { return {}; } };
function demoMsg(bookingId: string, m: Omit<ChatMsg, "id" | "at">) {
  const c = loadChat(); (c[bookingId] ||= []).push({ ...m, id: uid(), at: new Date().toISOString() });
  localStorage.setItem(CHAT_KEY, JSON.stringify(c));
}
function demoAbrirChat(b: Booking) {
  if ((loadChat()[b.id] ?? []).some((m) => m.kind === "endereco")) return;
  demoMsg(b.id, { sender: "sistema", kind: "aviso", body: "Pix confirmado. A partir de agora vocês conversam por aqui." });
  if (b.location === "estudio") {
    let a: { cep: string; street: string; number: string; complement: string } | null = null;
    try { a = JSON.parse(localStorage.getItem(STUDIO_KEY) || "null"); } catch { a = null; }
    demoMsg(b.id, { sender: "profissional", kind: "endereco", body: a ? `Endereço do estúdio: ${[a.street, a.number, a.complement].filter(Boolean).join(", ")} · ${b.proNeighborhood} · CEP ${a.cep}` : "O endereço do estúdio ainda não foi cadastrado. Peça aqui no chat." });
  } else if (b.addressText) demoMsg(b.id, { sender: "cliente", kind: "endereco", body: "Meu endereço: " + b.addressText });
}
/** O chat fica aberto para escrever só com a reserva confirmada (Pix recebido). */
export const chatAberto = (b: Booking) => b.status === "confirmada";
export const temChat = (b: Booking) => ["confirmada", "concluida", "nao_compareceu", "cancelada_cliente", "cancelada_profissional", "em_analise", "reembolsada"].includes(b.status);
export async function getMessages(bookingId: string): Promise<ChatMsg[]> {
  if (DEMO) return loadChat()[bookingId] ?? [];
  const { data, error } = await sb().from("booking_messages").select("id, sender, kind, body, created_at").eq("booking_id", bookingId).order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({ id: r.id, sender: r.sender, kind: r.kind, body: r.body, at: r.created_at }));
}
/** Mensagens de várias reservas numa consulta só (tela Conversas). */
export async function getMessagesOf(ids: string[]): Promise<Record<string, ChatMsg[]>> {
  const out: Record<string, ChatMsg[]> = Object.fromEntries(ids.map((id) => [id, []]));
  if (!ids.length) return out;
  if (DEMO) { const c = loadChat(); for (const id of ids) out[id] = c[id] ?? []; return out; }
  const { data, error } = await sb().from("booking_messages").select("id, booking_id, sender, kind, body, created_at").in("booking_id", ids).order("created_at").limit(2000);
  if (error) throw new Error(error.message);
  for (const r of data ?? []) out[r.booking_id]?.push({ id: r.id, sender: r.sender, kind: r.kind, body: r.body, at: r.created_at, bookingId: r.booking_id });
  return out;
}
// ---- vários serviços marcados juntos = um pedido só: uma conversa e um cartão ----
/** Junta as reservas do mesmo grupo (na ordem da lista). Reserva sem grupo vira um pedido de um serviço. */
export function juntarPedidos(list: Booking[]): Booking[][] {
  const out: Booking[][] = [], por = new Map<string, Booking[]>();
  for (const b of list) {
    if (!b.grupo) { out.push([b]); continue; }
    const g = por.get(b.grupo);
    if (g) g.push(b); else { const n = [b]; por.set(b.grupo, n); out.push(n); }
  }
  for (const g of out) g.sort((a, z) => a.startsAt.localeCompare(z.startsAt));
  return out;
}
/** Reserva onde a mensagem nova é gravada: a primeira do pedido que ainda está confirmada. */
export const chatDoPedido = (g: Booking[]) => g.find((x) => x.status === "confirmada") ?? g[0];
/**
 * Junta as mensagens das reservas de um pedido numa conversa só. O banco abre o chat em cada
 * reserva confirmada, então o aviso do Pix e o endereço repetidos aparecem uma vez só.
 */
export function unirConversa(porReserva: Record<string, ChatMsg[]>): ChatMsg[] {
  const todas = Object.entries(porReserva).flatMap(([id, ms]) => ms.map((m) => ({ ...m, bookingId: id })));
  todas.sort((a, z) => a.at.localeCompare(z.at));
  const visto = new Set<string>();
  return todas.filter((m) => {
    if (m.kind === "texto") return true;
    const k = `${m.sender}|${m.kind}|${m.body}`;
    if (visto.has(k)) return false;
    visto.add(k); return true;
  });
}
export async function sendMessage(bookingId: string, texto: string, quem: "cliente" | "profissional") {
  const t = texto.trim();
  if (!t) throw new Error("Escreva uma mensagem");
  if (t.length > 1000) throw new Error("Mensagem muito longa (máximo 1000 letras)");
  if (DEMO) { demoMsg(bookingId, { sender: quem, kind: "texto", body: t }); return; }
  const { error } = await sb().rpc("enviar_mensagem", { p_booking: bookingId, p_texto: t });
  if (error) throw new Error(error.message);
}
// Mensagens novas (o balão redondo da tela inicial). O "já vi" fica só neste aparelho:
// guarda, por reserva, a hora da última mensagem que apareceu na tela. Mensagens anteriores
// ao primeiro uso neste aparelho não contam como novas.
type Visto = { u: string; desde: string; b: Record<string, string> };
/** Guardado por conta: se outra pessoa entrar neste aparelho, recomeça do zero. Sair da conta apaga. */
function loadVisto(u: string): Visto {
  try { const v = JSON.parse(localStorage.getItem(VISTO_KEY) || "null"); if (v?.u === u && v.desde && v.b) return v; } catch { /* recomeça */ }
  const v = { u, desde: new Date().toISOString(), b: {} };
  localStorage.setItem(VISTO_KEY, JSON.stringify(v));
  return v;
}
/** Marca como lidas as mensagens desta reserva até `ate` (a conversa apareceu na tela). */
export function marcarChatVisto(u: string, bookingId: string, ate: string) {
  const v = loadVisto(u);
  if (v.b[bookingId] && Date.parse(v.b[bookingId]) >= Date.parse(ate)) return;
  v.b[bookingId] = ate;
  localStorage.setItem(VISTO_KEY, JSON.stringify(v));
  window.dispatchEvent(new Event("theguy-chat-visto"));
}
export type MsgNova = { bookingId: string; quem: "cliente" | "profissional" };
/** Quantas mensagens desta conversa ainda não apareceram na tela (só as que a outra pessoa mandou). */
export function contaNovas(u: string, bookingId: string, quem: "cliente" | "profissional", msgs: ChatMsg[]) {
  const v = loadVisto(u), t = (id: string) => Math.max(Date.parse(v.desde), v.b[id] ? Date.parse(v.b[id]) : 0);
  // numa conversa de pedido cada mensagem conta pela reserva onde foi gravada
  return msgs.filter((m) => Date.parse(m.at) > t(m.bookingId ?? bookingId) && (quem === "cliente" ? m.sender !== "cliente" : m.sender === "cliente")).length;
}
/** Mensagens que a outra pessoa mandou e que ainda não apareceram na tela (uma entrada por mensagem). */
export async function mensagensNovas(me: NonNullable<Me>): Promise<MsgNova[]> {
  const v = loadVisto(me.id);
  const t = (iso?: string) => (iso ? Date.parse(iso) : 0);
  const nova = (bookingId: string, at: string) => t(at) > t(v.desde) && t(at) > t(v.b[bookingId]);
  // pedido com vários serviços: o aviso do Pix e o endereço repetidos em cada reserva contam uma vez só
  const ja = new Set<string>();
  const repetida = (grupo: string | null | undefined, sender: string, kind: string, body: string) => {
    if (!grupo || kind === "texto") return false;
    const k = `${grupo}|${sender}|${kind}|${body}`;
    if (ja.has(k)) return true;
    ja.add(k); return false;
  };
  if (DEMO) {
    const chat = loadChat(), out: MsgNova[] = [];
    for (const b of load().bookings) for (const m of chat[b.id] ?? []) {
      if (!nova(b.id, m.at) || repetida(b.grupo, m.sender, m.kind, m.body)) continue;
      if (m.sender !== "cliente") out.push({ bookingId: b.id, quem: "cliente" });
      if (b.proId === me.proId && m.sender === "cliente") out.push({ bookingId: b.id, quem: "profissional" });
    }
    return out;
  }
  const mes = new Date(Date.now() - 30 * 864e5).toISOString();
  const { data, error } = await sb().from("booking_messages")
    .select("booking_id, sender, kind, body, created_at, bookings!inner(client_id, professional_id, grupo)")
    .gt("created_at", v.desde > mes ? v.desde : mes).order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  const out: MsgNova[] = [];
  for (const r of (data ?? []) as unknown as { booking_id: string; sender: string; kind: string; body: string; created_at: string; bookings: { client_id: string | null; professional_id: string; grupo: string | null } }[]) {
    if (!nova(r.booking_id, r.created_at) || repetida(r.bookings.grupo, r.sender, r.kind, r.body)) continue;
    if (r.bookings.client_id === me.id && r.sender !== "cliente") out.push({ bookingId: r.booking_id, quem: "cliente" });
    else if (me.proId && r.bookings.professional_id === me.proId && r.sender === "cliente") out.push({ bookingId: r.booking_id, quem: "profissional" });
  }
  return out;
}
/** Chave Pix da profissional para pagar esta reserva (só a cliente dela, enquanto o Pix está pendente). */
export async function getBookingPix(b: Booking): Promise<{ key: string; name: string | null } | null> {
  if (DEMO) return b.pixKey ? { key: b.pixKey, name: b.pixName } : null;
  const { data, error } = await sb().rpc("pix_da_reserva", { p_booking: b.id });
  const k = (data as { pix_key: string | null; pix_name: string | null }[] | null)?.[0];
  if (error || !k?.pix_key) return null;
  return { key: k.pix_key, name: k.pix_name };
}
/** Endereço da casa (atendimento em casa): a cliente sempre vê o dela; a profissional só depois do Pix confirmado. */
export async function getBookingAddress(b: Booking): Promise<string | null> {
  if (b.location !== "casa") return null;
  if (DEMO) return b.addressText;
  const { data, error } = await sb().rpc("endereco_reserva", { p_booking: b.id });
  if (error) return null;
  return (data as string | null) ?? null;
}

export type Acao = "informar_pagamento" | "confirmar_pagamento" | "confirmar_valor" | "aceitar_valor" | "recusar_valor" | "cancelar" | "recusar" | "concluir" | "nao_compareceu";
/** Muda o estado de uma reserva. No banco, a função acao_reserva confere se a pessoa pode. */
export async function bookingAction(id: string, acao: Acao, valor?: number, quem: "cliente" | "profissional" = "cliente") {
  if (DEMO) {
    const db = load(), b = db.bookings.find((x) => x.id === id);
    if (!b) return;
    const paid = ["pagamento_informado", "confirmada"].includes(b.status);
    const set: Partial<Record<Acao, () => void>> = {
      informar_pagamento: () => { b.status = "pagamento_informado"; },
      confirmar_pagamento: () => { b.status = "confirmada"; demoAbrirChat(b); },
      confirmar_valor: () => { const v = valor!; b.status = v > b.servicePrice ? "aguardando_aceite" : "aguardando_pagamento"; b.servicePrice = v; b.total = v + b.travelFee; },
      aceitar_valor: () => { b.status = "aguardando_pagamento"; },
      recusar_valor: () => { b.status = "cancelada_cliente"; },
      cancelar: () => {
        if (quem === "profissional") { b.status = "cancelada_profissional"; return; }
        b.cancelFee = paid ? cancelFee(b.startsAt, b.servicePrice, b.fromSuggestion) : 0; b.status = "cancelada_cliente";
      },
      recusar: () => { b.status = "recusada"; },
      concluir: () => { b.status = "concluida"; },
      nao_compareceu: () => { b.status = "nao_compareceu"; b.cancelFee = Math.round(b.servicePrice * 0.5) + b.travelFee; },
    };
    set[acao]?.(); save(db); return;
  }
  const { error } = await sb().rpc("acao_reserva", { p_booking: id, p_acao: acao, p_valor: valor ?? null });
  if (error) throw new Error(error.message);
}

// ---------------- avaliações ----------------
/** A profissional só marca "Atendimento feito" se a cliente não confirmar em 48h. */
export const CONFIRMA_H = 48;
/** Já passou do horário e a cliente ainda não confirmou se o serviço foi feito do jeito certo. */
export const faltaConfirmar = (b: Booking) => b.status === "confirmada" && new Date(b.startsAt).getTime() <= Date.now();
/** Pode avaliar: confirmando o serviço agora, ou uma reserva marcada como feita pela profissional ainda sem nota. */
export const podeAvaliar = (b: Booking) => faltaConfirmar(b) || (["concluida", "nao_compareceu"].includes(b.status) && b.rating == null && Date.now() - new Date(b.startsAt).getTime() < 7 * 864e5);
/** A cliente confirma (ok) ou reclama (não ok) e dá a nota de 0 a 5, com comentário. */
export async function avaliarServico(id: string, ok: boolean, nota: number, comentario: string) {
  const c = comentario.trim();
  if (!Number.isInteger(nota) || nota < 0 || nota > 5) throw new Error("Escolha de 0 a 5 estrelas");
  if (!ok && c.length < 10) throw new Error("Conte o que aconteceu (pelo menos 10 letras)");
  if (c.length > 600) throw new Error("Comentário muito longo (até 600 letras)");
  if (DEMO) {
    const db = load(), b = db.bookings.find((x) => x.id === id);
    if (b) { b.status = ok ? "concluida" : "em_analise"; b.rating = nota; b.reviewComment = ok ? c || null : null; b.reclamacao = !ok; if (!ok) localStorage.setItem("theguy-reclamacao-" + id, c); save(db); }
    return;
  }
  const { error } = await sb().rpc("avaliar_servico", { p_booking: id, p_ok: ok, p_nota: nota, p_comentario: c || null });
  if (error) throw new Error(error.message);
  refreshPros();
}
/** Comentários (elogios) que aparecem no perfil público. */
export async function reviewsOf(proId: string): Promise<Review[]> {
  if (DEMO || isExample(proId)) {
    if (!DEMO) return [];
    return load().bookings.filter((b) => b.proId === proId && b.rating != null && !b.reclamacao && b.reviewComment)
      .map((b) => ({ nota: b.rating!, comentario: b.reviewComment!, cliente: b.clientName.split(" ")[0] || "Cliente", quando: b.startsAt, servico: b.serviceName }));
  }
  const { data, error } = await sb().rpc("avaliacoes_da_profissional", { p_pro: proId });
  if (error) return [];
  return (data ?? []).map((r: { nota: number; comentario: string; cliente: string; quando: string; servico: string }) => ({ ...r }));
}

// Google: a profissional liga a ficha dela no Google Maps; a equipe confere antes de valer.
const G_KEY = "theguy-google-v1";
const FICHAS_EXEMPLO: GoogleFicha[] = [
  { placeId: "exemplo-1", nome: "Studio de Beleza (exemplo)", endereco: "R. Comendador Araújo, 100 - Batel, Curitiba - PR", nota: 4.8, total: 126 },
  { placeId: "exemplo-2", nome: "Espaço Beleza Centro (exemplo)", endereco: "R. XV de Novembro, 500 - Centro, Curitiba - PR", nota: 4.6, total: 58 },
];
async function googleFn<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb().functions.invoke("avaliacoes-google", { body });
  if (error) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const msg = await (error as any).context?.json?.().then((j: { erro?: string }) => j.erro).catch(() => null);
    throw new Error(msg || "A ligação com o Google não respondeu. Tente mais tarde.");
  }
  return data as T;
}
type FichaFn = { place_id: string; nome: string; endereco: string; nota: number | null; total: number };
const deFn = (f: FichaFn): GoogleFicha => ({ placeId: f.place_id, nome: f.nome, endereco: f.endereco, nota: f.nota, total: f.total });
export async function meuGoogle(): Promise<MeuGoogle> {
  if (DEMO) { try { return JSON.parse(localStorage.getItem(G_KEY) || "null"); } catch { return null; } }
  const { data } = await sb().rpc("meu_google").maybeSingle<{ google_place_id: string | null; google_name: string; google_address: string; google_rating: number | null; google_count: number; google_status: "pendente" | "conferido" | "recusado"; google_updated_at: string | null }>();
  if (!data?.google_place_id) return null;
  return { placeId: data.google_place_id, nome: data.google_name, endereco: data.google_address, nota: data.google_rating == null ? null : Number(data.google_rating), total: data.google_count, status: data.google_status, atualizado: data.google_updated_at };
}
export async function buscarNoGoogle(q: string): Promise<GoogleFicha[]> {
  if (q.trim().length < 3) throw new Error("Escreva o nome do seu estúdio como aparece no Google");
  if (DEMO) return FICHAS_EXEMPLO;
  const r = await googleFn<{ fichas: FichaFn[] }>({ acao: "buscar", q });
  return (r.fichas ?? []).map(deFn);
}
export async function ligarGoogle(f: GoogleFicha) {
  if (DEMO) { localStorage.setItem(G_KEY, JSON.stringify({ ...f, status: "pendente", atualizado: new Date().toISOString() })); return; }
  await googleFn({ acao: "ligar", place_id: f.placeId });
}
/** Busca a nota de novo no Google (o servidor só vai ao Google uma vez por dia). */
export async function atualizarGoogle() {
  if (DEMO) return;
  await googleFn({ acao: "atualizar" }).catch(() => null);
}
export async function desligarGoogle() {
  if (DEMO) { localStorage.removeItem(G_KEY); return; }
  const { error } = await sb().rpc("desligar_google");
  if (error) throw new Error(error.message);
  refreshPros();
}

// Equipe: reclamações e fichas do Google para conferir
export type Reclamacao = { booking: string; profissional: string; cliente: string; servico: string; quando: string; total: number; nota: number; comentario: string; status: BookingStatus };
export async function reclamacoes(): Promise<Reclamacao[]> {
  if (DEMO) return load().bookings.filter((b) => b.reclamacao).map((b) => ({ booking: b.id, profissional: b.proName, cliente: b.clientName, servico: b.serviceName, quando: b.startsAt, total: b.total, nota: b.rating ?? 0, comentario: localStorage.getItem("theguy-reclamacao-" + b.id) ?? "", status: b.status }));
  const { data, error } = await sb().rpc("reclamacoes");
  if (error) throw new Error(error.message);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((r: any) => ({ booking: r.booking, profissional: r.profissional, cliente: r.cliente, servico: r.servico, quando: r.quando, total: Number(r.total), nota: r.nota, comentario: r.comentario ?? "", status: r.status }));
}
export async function resolverReclamacao(id: string, reembolsar: boolean) {
  if (DEMO) { const db = load(), b = db.bookings.find((x) => x.id === id); if (b) { b.status = reembolsar ? "reembolsada" : "concluida"; save(db); } return; }
  const { error } = await sb().rpc("resolver_reclamacao", { p_booking: id, p_reembolsar: reembolsar });
  if (error) throw new Error(error.message);
}
export type FichaParaConferir = GoogleFicha & { proId: string; profissional: string; status: "pendente" | "conferido" | "recusado" };
export async function googleParaConferir(): Promise<FichaParaConferir[]> {
  if (DEMO) { const g = await meuGoogle(); return g ? [{ ...g, proId: DEMO_ME, profissional: demoMine().name }] : []; }
  const { data, error } = await sb().rpc("google_para_conferir");
  if (error) throw new Error(error.message);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((r: any) => ({ proId: r.professional, profissional: r.profissional, placeId: r.google_place_id, nome: r.google_name ?? "", endereco: r.google_address ?? "", nota: r.google_rating == null ? null : Number(r.google_rating), total: r.google_count, status: r.google_status }));
}
export async function conferirGoogle(proId: string, ok: boolean) {
  if (DEMO) { const g = await meuGoogle(); if (g) localStorage.setItem(G_KEY, JSON.stringify({ ...g, status: ok ? "conferido" : "recusado" })); return; }
  const { error } = await sb().rpc("conferir_google", { p_pro: proId, p_ok: ok });
  if (error) throw new Error(error.message);
  refreshPros();
}
/** Link da ficha no Google Maps. */
export const googleMapsLink = (placeId: string, nome = "") => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(nome || "Google")}&query_place_id=${encodeURIComponent(placeId)}`;

/** Só dá para sugerir outro horário para reservas que começam daqui a mais de 6 horas (e o novo também). */
export const SUGESTAO_MIN_H = 6;
export const podeSugerir = (b: Booking) => ACTIVE.includes(b.status) && !b.suggestedStartsAt && new Date(b.startsAt).getTime() - Date.now() > SUGESTAO_MIN_H * 36e5;
/** A profissional sugere outro horário; o banco confere expediente, bloqueios e intervalo. */
export async function suggestTime(id: string, quando: Date) {
  if (isNaN(quando.getTime())) throw new Error("Escolha o novo horário");
  if (quando.getTime() - Date.now() < SUGESTAO_MIN_H * 36e5) throw new Error(`O novo horário precisa ser daqui a mais de ${SUGESTAO_MIN_H} horas`);
  if (DEMO) { const db = load(), b = db.bookings.find((x) => x.id === id); if (b) { b.suggestedStartsAt = quando.toISOString(); save(db); } return; }
  const { error } = await sb().rpc("sugerir_horario", { p_booking: id, p_quando: quando.toISOString() });
  if (error) throw new Error(error.message);
}
/** A cliente aceita (a reserva muda de horário) ou recusa (fica no horário de antes). */
export async function answerSuggestion(id: string, aceitar: boolean) {
  if (DEMO) {
    const db = load(), b = db.bookings.find((x) => x.id === id);
    if (b?.suggestedStartsAt) { if (aceitar) { b.startsAt = b.suggestedStartsAt; b.fromSuggestion = true; } b.suggestedStartsAt = null; save(db); }
    return;
  }
  const { error } = await sb().rpc("responder_sugestao", { p_booking: id, p_aceitar: aceitar });
  if (error) throw new Error(error.message);
}

// ---------------- parceiras ----------------
export type Application = { id: string; createdAt: string; name: string; category: string; neighborhood: string; instagram: string; whatsapp: string; home: boolean; status: "pendente" | "aprovada" | "recusada"; mine: boolean };
const APPS_KEY = "theguy-pedidos-v1";
const demoApps = (): Application[] => { try { return JSON.parse(localStorage.getItem(APPS_KEY) || "[]"); } catch { return []; } };
export async function sendPartnerApplication(a: { name: string; category: string; neighborhood: string; instagram: string; whatsapp: string; home: boolean }) {
  if (DEMO) { localStorage.setItem(APPS_KEY, JSON.stringify([{ id: uid(), createdAt: new Date().toISOString(), name: a.name, category: a.category, neighborhood: a.neighborhood, instagram: a.instagram, whatsapp: a.whatsapp, home: a.home, status: "pendente", mine: true }, ...demoApps()])); return; }
  const { error } = await sb().from("partner_applications").insert({ name: a.name, category_id: a.category, neighborhood: a.neighborhood, instagram: a.instagram, whatsapp: a.whatsapp, home_service: a.home });
  if (error) throw new Error(/duplicate|unique/i.test(error.message) ? "Você já tem um pedido em análise" : error.message);
}
/** Para a equipe (admin): todos os pedidos. Para os outros: só o próprio. */
export async function getApplications(): Promise<Application[]> {
  if (DEMO) return demoApps();
  const { data: { user } } = await sb().auth.getUser();
  const { data, error } = await sb().from("partner_applications").select("id, created_at, name, category_id, neighborhood, instagram, whatsapp, home_service, status, user_id").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((r: any) => ({ id: r.id, createdAt: r.created_at, name: r.name, category: r.category_id ?? "", neighborhood: r.neighborhood, instagram: r.instagram, whatsapp: r.whatsapp, home: r.home_service, status: r.status, mine: r.user_id === user?.id }));
}
export async function decideApplication(id: string, aprovar: boolean) {
  if (DEMO) { localStorage.setItem(APPS_KEY, JSON.stringify(demoApps().map((a) => (a.id === id ? { ...a, status: aprovar ? "aprovada" : "recusada" } : a)))); return; }
  const { error } = await sb().rpc(aprovar ? "aprovar_parceira" : "recusar_parceira", { p_app: id });
  if (error) throw new Error(error.message);
  refreshPros();
}

export const commissionOf = (servicePrice: number) => Math.round(servicePrice * COMISSAO * 100) / 100;
