"use client";
// Painel da profissional (v1): reservas, valor final da coloração, confirmação do Pix e avisos por WhatsApp.
// Agenda, serviços e taxa de deslocamento: por enquanto a equipe ajusta pelo Supabase (próxima etapa).
import { useEffect, useState } from "react";
import NeedLogin from "@/components/NeedLogin";
import Screen from "@/components/Screen";
import { ACTIVE, bookingAction, commissionOf, proBookings, type Acao } from "@/lib/api";
import { brl, waLink } from "@/lib/rules";
import { useApp } from "@/lib/state";
import { STATUS } from "@/lib/status";
import type { Booking } from "@/lib/types";

export default function Painel() {
  const { me, meReady, toast } = useApp();
  const [list, setList] = useState<Booking[] | null>(null);
  const [tab, setTab] = useState<"pend" | "prox" | "hist">("pend");
  const [valor, setValor] = useState<Record<string, string>>({});
  const load = () => me?.proId && proBookings(me.proId).then(setList).catch(() => setList([]));
  useEffect(() => { load(); }, [me?.proId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (meReady && !me) return <Screen kind="back" title="Painel" back="/perfil"><NeedLogin what="seu painel" /></Screen>;
  if (me && !me.proId) return <Screen kind="back" title="Painel" back="/perfil"><p className="empty">Esta conta ainda não está ligada a um perfil de profissional. Fale com a equipe do The Guy.</p></Screen>;

  const act = async (b: Booking, a: Acao, v?: number) => {
    try { await bookingAction(b.id, a, v, "profissional"); toast("Feito"); load(); } catch (e) { toast((e as Error).message); }
  };
  const pend = (list ?? []).filter((b) => ["aguardando_valor", "pagamento_informado", "aguardando_pagamento", "aguardando_aceite"].includes(b.status));
  const prox = (list ?? []).filter((b) => b.status === "confirmada");
  const hist = (list ?? []).filter((b) => !ACTIVE.includes(b.status));
  const show = tab === "pend" ? pend : tab === "prox" ? prox : hist;
  const when = (b: Booking) => new Date(b.startsAt).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const devido = hist.filter((b) => b.status === "concluida").reduce((t, b) => t + commissionOf(b.servicePrice), 0);

  return (
    <Screen kind="back" title="Painel da profissional" back="/perfil">
      <div className="pad sect">
        <div className="row">
          <button className="chip" aria-pressed={tab === "pend"} onClick={() => setTab("pend")}>Pendentes{pend.length ? ` (${pend.length})` : ""}</button>
          <button className="chip" aria-pressed={tab === "prox"} onClick={() => setTab("prox")}>Confirmadas</button>
          <button className="chip" aria-pressed={tab === "hist"} onClick={() => setTab("hist")}>Histórico</button>
        </div>
        {tab === "hist" && devido > 0 && <p className="warn">Comissão do The Guy sobre atendimentos realizados: <b>{brl(devido)}</b> (15% do serviço, sem o deslocamento).</p>}
        <div className="list">
          {!list && <p className="loading">Carregando…</p>}
          {list && !show.length && <p className="empty">Nada por aqui.</p>}
          {show.map((b) => (
            <article key={b.id} className="card">
              <div className="row" style={{ justifyContent: "space-between" }}><b>{b.serviceName}</b><b>{brl(b.total)}</b></div>
              <div className="meta">{when(b)} · {b.clientName || "Cliente"} · {b.location === "casa" ? "Em casa: " + b.addressText : "No estúdio"}</div>
              {b.details && <div className="meta">{b.details}</div>}
              {b.notes && <div className="meta">Obs.: {b.notes}</div>}
              <div><span className={"status" + (b.status === "confirmada" ? "" : " soft")}>{STATUS[b.status]}</span></div>
              {b.status === "aguardando_valor" && (
                <div className="form">
                  <label>Valor final do serviço (estimado {brl(b.servicePrice)})<input inputMode="decimal" value={valor[b.id] ?? ""} onChange={(e) => setValor({ ...valor, [b.id]: e.target.value })} placeholder={String(b.servicePrice)} /></label>
                  <button className="btn" onClick={() => act(b, "confirmar_valor", Number((valor[b.id] || String(b.servicePrice)).replace(",", ".")))}>Confirmar valor</button>
                  <p className="meta" style={{ margin: 0 }}>Igual ou menor confirma direto. Maior, a cliente precisa aceitar.</p>
                </div>
              )}
              {["aguardando_pagamento", "pagamento_informado"].includes(b.status) && <button className="btn" onClick={() => act(b, "confirmar_pagamento")}>Recebi o Pix</button>}
              {b.status === "confirmada" && new Date(b.startsAt) < new Date() && (
                <div className="row"><button className="btn" onClick={() => act(b, "concluir")}>Atendimento feito</button><button className="btn ghost" onClick={() => act(b, "nao_compareceu")}>Não compareceu</button></div>
              )}
              {ACTIVE.includes(b.status) && (
                <div className="row">
                  <a className="chip" href={waLink(b.clientPhone, `Oi, ${b.clientName.split(" ")[0] || ""}! Aqui é do The Guy, sobre seu horário de ${b.serviceName} em ${when(b)}.`)} target="_blank" rel="noreferrer">WhatsApp da cliente</a>
                  <button className="chip" onClick={() => act(b, b.status === "confirmada" ? "cancelar" : "recusar")}>{b.status === "confirmada" ? "Cancelar" : "Recusar"}</button>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </Screen>
  );
}
