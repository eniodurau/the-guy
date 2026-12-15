"use client";
// Pedidos de parceiras (só equipe do The Guy). Aprovar cria o perfil de profissional da conta.
import { useEffect, useState } from "react";
import NeedLogin from "@/components/NeedLogin";
import Screen from "@/components/Screen";
import { decideApplication, getApplications, type Application } from "@/lib/api";
import { CATS } from "@/lib/catalog";
import { waLink } from "@/lib/rules";
import { useApp } from "@/lib/state";
import { DEMO } from "@/lib/supabase";

export default function Parceiras() {
  const { me, meReady, toast } = useApp();
  const [list, setList] = useState<Application[] | null>(null);
  const [tab, setTab] = useState<"pendente" | "aprovada" | "recusada">("pendente");
  const [busy, setBusy] = useState<string | null>(null);
  const admin = DEMO || me?.profile.role === "admin";
  const load = () => getApplications().then(setList).catch((e) => { toast(e.message); setList([]); });
  useEffect(() => { if (admin) load(); }, [admin]); // eslint-disable-line react-hooks/exhaustive-deps

  if (meReady && !me) return <Screen kind="back" title="Pedidos de parceiras" back="/perfil"><NeedLogin what="os pedidos" /></Screen>;
  if (me && !admin) return <Screen kind="back" title="Pedidos de parceiras" back="/perfil"><p className="empty">Só a equipe do The Guy vê esta tela.</p></Screen>;

  const decidir = async (a: Application, aprovar: boolean) => {
    if (!confirm(aprovar ? `Aprovar ${a.name} como profissional?` : `Recusar o pedido de ${a.name}?`)) return;
    setBusy(a.id);
    try { await decideApplication(a.id, aprovar); toast(aprovar ? "Aprovada. O Painel já aparece no Perfil dela." : "Pedido recusado", aprovar); await load(); }
    catch (e) { toast((e as Error).message); } finally { setBusy(null); }
  };
  const show = (list ?? []).filter((a) => a.status === tab);
  const n = (s: Application["status"]) => (list ?? []).filter((a) => a.status === s).length;
  const cat = (id: string) => CATS.find((c) => c.id === id)?.nome ?? id;

  return (
    <Screen kind="back" title="Pedidos de parceiras" back="/perfil">
      <div className="tabs">
        <button className="chip" aria-pressed={tab === "pendente"} onClick={() => setTab("pendente")}>Pendentes{n("pendente") ? ` (${n("pendente")})` : ""}</button>
        <button className="chip" aria-pressed={tab === "aprovada"} onClick={() => setTab("aprovada")}>Aprovadas</button>
        <button className="chip" aria-pressed={tab === "recusada"} onClick={() => setTab("recusada")}>Recusadas</button>
      </div>
      <div className="pad sect">
        {tab === "pendente" && <p className="warn">Antes de aprovar, confira pelo WhatsApp o CNPJ (MEI serve), um documento e fotos do trabalho dela.</p>}
        <div className="list">
          {!list && <p className="loading">Carregando…</p>}
          {list && !show.length && <p className="empty">Nenhum pedido aqui.</p>}
          {show.map((a) => (
            <article key={a.id} className="card">
              <div className="row" style={{ justifyContent: "space-between" }}><b>{a.name}</b><span className="meta">{new Date(a.createdAt).toLocaleDateString("pt-BR")}</span></div>
              <div className="meta">{cat(a.category)} · {a.neighborhood}{a.home ? " · atende em casa" : ""}</div>
              <div className="meta">WhatsApp: {a.whatsapp}{a.instagram ? ` · Instagram: ${a.instagram}` : ""}</div>
              <div className="row">
                <a className="chip" href={waLink(a.whatsapp, `Oi, ${a.name.split(" ")[0]}! Aqui é da equipe do The Guy, sobre seu cadastro de parceira.`)} target="_blank" rel="noreferrer">Chamar no WhatsApp</a>
                {a.instagram && <a className="chip" href={`https://instagram.com/${encodeURIComponent(a.instagram.replace(/^@/, "").trim())}`} target="_blank" rel="noreferrer">Ver Instagram</a>}
              </div>
              {a.status === "pendente" && (
                <div className="row">
                  <button className="btn" disabled={busy === a.id} onClick={() => decidir(a, true)}>Aprovar</button>
                  <button className="btn ghost" disabled={busy === a.id} onClick={() => decidir(a, false)}>Recusar</button>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </Screen>
  );
}
