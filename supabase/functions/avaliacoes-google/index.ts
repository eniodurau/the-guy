// Liga o perfil da profissional à ficha dela no Google (Google Maps) e traz a nota e o número de avaliações.
// Roda no servidor do Supabase (Edge Function), porque a chave do Google não pode ir para o navegador.
//
// Precisa do segredo GOOGLE_MAPS_KEY (Supabase > Edge Functions > Secrets), uma chave do Google Cloud
// com a "Places API (New)" ligada e restrita só a ela.
//
// Ações (POST, JSON, com o login da profissional):
//   { acao: "buscar", q: "Studio Bella Batel" }  → até 5 fichas parecidas (nome, endereço, nota)
//   { acao: "ligar", place_id: "ChIJ..." }       → guarda a ficha escolhida; fica "pendente" até a equipe conferir
//   { acao: "atualizar" }                         → busca de novo a nota (no máximo 1 vez por dia)
import { createClient } from "npm:@supabase/supabase-js@2";

const GOOGLE = "https://places.googleapis.com/v1";
const CAMPOS = "id,displayName,formattedAddress,rating,userRatingCount";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resp = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

type Ficha = { place_id: string; nome: string; endereco: string; nota: number | null; total: number };
// deno-lint-ignore no-explicit-any
const ficha = (p: any): Ficha => ({
  place_id: String(p.id ?? ""),
  nome: String(p.displayName?.text ?? "").slice(0, 200),
  endereco: String(p.formattedAddress ?? "").slice(0, 300),
  nota: typeof p.rating === "number" ? Math.round(p.rating * 10) / 10 : null,
  total: Number.isInteger(p.userRatingCount) ? p.userRatingCount : 0,
});

async function google(path: string, init: RequestInit, mask: string) {
  const key = Deno.env.get("GOOGLE_MAPS_KEY");
  if (!key) throw new Error("A ligação com o Google ainda não foi configurada");
  const r = await fetch(GOOGLE + path, { ...init, headers: { ...(init.headers ?? {}), "X-Goog-Api-Key": key, "X-Goog-FieldMask": mask } });
  if (!r.ok) { console.error("google", r.status); throw new Error("O Google não respondeu. Tente de novo mais tarde."); }
  return r.json();
}
const detalhes = async (placeId: string) => {
  if (!/^[A-Za-z0-9_-]{10,300}$/.test(placeId)) throw new Error("Ficha do Google inválida");
  return ficha(await google(`/places/${encodeURIComponent(placeId)}?languageCode=pt-BR`, { method: "GET" }, CAMPOS));
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return resp("ok");
  if (req.method !== "POST") return resp({ erro: "Método não permitido" }, 405);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return resp({ erro: "Entre na sua conta" }, 401);
    const { data: pro } = await admin.from("professionals").select("id, active, google_place_id, google_updated_at, google_buscas, google_buscas_em").eq("user_id", user.id).maybeSingle();
    if (!pro || !pro.active) return resp({ erro: "Só profissionais ativas podem ligar o Google" }, 403);

    // cada chamada ao Google custa: no máximo 20 buscas/ligações por dia por profissional
    const LIMITE = 20;
    const conta = async () => {
      const novoDia = !pro.google_buscas_em || Date.now() - Date.parse(pro.google_buscas_em) > 24 * 3600e3;
      const n = novoDia ? 0 : pro.google_buscas ?? 0;
      if (n >= LIMITE) throw new Error("Muitas buscas hoje. Tente de novo amanhã.");
      await admin.from("professionals").update({ google_buscas: n + 1, ...(novoDia ? { google_buscas_em: new Date().toISOString() } : {}) }).eq("id", pro.id);
    };

    const body = await req.json().catch(() => ({}));
    if (body.acao === "buscar") {
      const q = String(body.q ?? "").trim().slice(0, 120);
      if (q.length < 3) return resp({ erro: "Escreva o nome do seu estúdio como aparece no Google" }, 400);
      await conta();
      const data = await google("/places:searchText", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          textQuery: q, languageCode: "pt-BR", regionCode: "BR", pageSize: 5,
          locationBias: { circle: { center: { latitude: -25.4284, longitude: -49.2733 }, radius: 30000 } }, // Curitiba
        }),
      }, CAMPOS.split(",").map((c) => "places." + c).join(","));
      return resp({ fichas: (data.places ?? []).slice(0, 5).map(ficha) });
    }

    if (body.acao === "ligar") {
      await conta();
      const f = await detalhes(String(body.place_id ?? ""));
      const { error } = await admin.from("professionals").update({
        google_place_id: f.place_id, google_name: f.nome, google_address: f.endereco,
        google_rating: f.nota, google_count: f.nota == null ? 0 : f.total,
        google_status: "pendente", google_updated_at: new Date().toISOString(),
      }).eq("id", pro.id);
      if (error) throw error;
      return resp({ ficha: f, status: "pendente" });
    }

    if (body.acao === "atualizar") {
      if (!pro.google_place_id) return resp({ ok: true });
      if (pro.google_updated_at && Date.now() - Date.parse(pro.google_updated_at) < 24 * 3600e3) return resp({ ok: true, recente: true });
      const f = await detalhes(pro.google_place_id);
      const { error } = await admin.from("professionals").update({
        google_rating: f.nota, google_count: f.nota == null ? 0 : f.total, google_updated_at: new Date().toISOString(),
      }).eq("id", pro.id).eq("google_place_id", pro.google_place_id);
      if (error) throw error;
      return resp({ ok: true, ficha: f });
    }

    return resp({ erro: "Ação desconhecida" }, 400);
  } catch (e) {
    return resp({ erro: e instanceof Error ? e.message : "Erro" }, 500);
  }
});
