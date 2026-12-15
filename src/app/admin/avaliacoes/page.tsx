"use client";
// Equipe do The Guy: reclamações das clientes e fichas do Google ligadas pelas profissionais.
import { useEffect, useState } from "react";
import NeedLogin from "@/components/NeedLogin";
import Screen from "@/components/Screen";
import { conferirGoogle, googleMapsLink, googleParaConferir, reclamacoes, resolverReclamacao, type FichaParaConferir, type Reclamacao } from "@/lib/api";
import { brl, nota } from "@/lib/rules";
import { useApp } from "@/lib/state";
import { STATUS } from "@/lib/status";
import { DEMO } from "@/lib/supabase";

export default function Avaliacoes() {
  const { me, meReady, toast } = useApp();
  const [tab, setTab] = useState<"recl" | "google">("recl");
  const [recl, setRecl] = useState<Reclamacao[] | null>(null);
  const [fichas, setFichas] = useState<FichaParaConferir[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const admin = DEMO || me?.profile.role === "admin";
  const load = () => {
    reclamacoes().then(setRecl).catch((e) => { toast(e.message); setRecl([]); });
    googleParaConferir().then(setFichas).catch((e) => { toast(e.message); setFichas([]); });
  };
  useEffect(() => { if (admin) load(); }, [admin]); // eslint-disable-line react-hooks/exhaustive-deps

  const titulo = "Avaliações e reclamações";
  if (meReady && !me) return <Screen kind="back" title={titulo} back="/perfil"><NeedLogin what="esta tela" /></Screen>;
  if (me && !admin) return <Screen kind="back" title={titulo} back="/perfil"><p className="empty">Só a equipe do The Guy vê esta tela.</p></Screen>;

  const resolver = async (r: Reclamacao, reembolsar: boolean) => {
    if (!confirm(reembolsar ? `Reembolsar ${brl(r.total)} para ${r.cliente}? A profissional devolve o valor por Pix.` : `Liberar o atendimento para ${r.profissional}? A reserva fica como Realizado.`)) return;
    setBusy(r.booking);
    try { await resolverReclamacao(r.booking, reembolsar); toast(reembolsar ? "Marcado como reembolsado" : "Liberado para a profissional", true); load(); }
    catch (e) { toast((e as Error).message); } finally { setBusy(null); }
  };
  const conferir = async (f: FichaParaConferir, ok: boolean) => {
    setBusy(f.proId);
    try { await conferirGoogle(f.proId, ok); toast(ok ? "Conferido. A nota do Google já conta no perfil." : "Ficha recusada", ok); load(); }
    catch (e) { toast((e as Error).message); } finally { setBusy(null); }
  };
  const abertas = (recl ?? []).filter((r) => r.status === "em_analise").length;
  const pend = (fichas ?? []).filter((f) => f.status === "pendente").length;

  return (
    <Screen kind="back" title={titulo} back="/perfil">
      <div className="tabs">
        <button className="chip" aria-pressed={tab === "recl"} onClick={() => setTab("recl")}>Reclamações{abertas ? ` (${abertas})` : ""}</button>
        <button className="chip" aria-pressed={tab === "google"} onClick={() => setTab("google")}>Google{pend ? ` (${pend})` : ""}</button>
      </div>
      <div className="pad sect">
        {tab === "recl" ? (
          <div className="list">
            <p className="warn">Antes de decidir, fale com as duas pelo chat da reserva ou pelo suporte. Reembolso: a profissional devolve o valor por Pix para a cliente.</p>
            {!recl && <p className="loading">Carregando…</p>}
            {recl && !recl.length && <p className="empty">Nenhuma reclamação.</p>}
            {recl?.map((r) => (
              <article key={r.booking} className="card">
                <div className="row" style={{ justifyContent: "space-between" }}><b>{r.servico}</b><b>{brl(r.total)}</b></div>
                <div className="meta">{r.profissional} · cliente {r.cliente} · {new Date(r.quando).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</div>
                <div className="meta">Nota: <span className="star">{"★".repeat(r.nota)}</span>{"☆".repeat(5 - r.nota)}</div>
                <p style={{ margin: 0 }}>“{r.comentario}”</p>
                <div><span className="status soft">{STATUS[r.status]}</span></div>
                {r.status === "em_analise" && (
                  <div className="row">
                    <button className="btn" disabled={busy === r.booking} onClick={() => resolver(r, false)}>Liberar para a profissional</button>
                    <button className="btn ghost" disabled={busy === r.booking} onClick={() => resolver(r, true)}>Reembolsar a cliente</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="list">
            <p className="warn">Abra a ficha no Google e confira se é mesmo da profissional (nome, endereço, fotos, Instagram). Só depois de conferida a nota do Google entra no perfil.</p>
            {!fichas && <p className="loading">Carregando…</p>}
            {fichas && !fichas.length && <p className="empty">Nenhuma profissional ligou o Google ainda.</p>}
            {fichas?.map((f) => (
              <article key={f.proId} className="card">
                <b>{f.profissional}</b>
                <div className="meta">No Google: {f.nome} · {f.endereco}</div>
                <div className="meta">{f.nota != null ? <><span className="star">★ {nota(f.nota)}</span> · {f.total} avaliações</> : "Sem avaliações no Google"}</div>
                <div><span className={"status" + (f.status === "conferido" ? " verde" : " soft")}>{f.status === "pendente" ? "Para conferir" : f.status === "conferido" ? "Conferido" : "Recusado"}</span></div>
                <div className="row">
                  <a className="chip" href={googleMapsLink(f.placeId, f.nome)} target="_blank" rel="noreferrer">Abrir no Google</a>
                  {f.status !== "conferido" && <button className="btn" disabled={busy === f.proId} onClick={() => conferir(f, true)}>É dela</button>}
                  {f.status !== "recusado" && <button className="btn ghost" disabled={busy === f.proId} onClick={() => conferir(f, false)}>Não é dela</button>}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </Screen>
  );
}
