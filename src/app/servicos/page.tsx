"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import NeedLogin from "@/components/NeedLogin";
import Screen from "@/components/Screen";
import { ACTIVE, bookingAction, myBookings } from "@/lib/api";
import { brl, ini } from "@/lib/rules";
import { useApp } from "@/lib/state";
import { STATUS } from "@/lib/status";
import type { Booking } from "@/lib/types";

const feitosOf = (l: Booking[] | null) => (l ?? []).filter((b) => !ACTIVE.includes(b.status));

export default function Servicos() {
  const { me, meReady, toast } = useApp();
  const [tab, setTab] = useState<"pend" | "conf" | "feitos">("pend");
  const [list, setList] = useState<Booking[] | null>(null);
  const load = () => myBookings().then(setList).catch(() => setList([]));
  useEffect(() => { if (me) load(); }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (new URLSearchParams(location.search).get("aba") === "confirmados") setTab("conf"); }, []); // vindo do balão de mensagens

  const ativos = (list ?? []).filter((b) => ACTIVE.includes(b.status)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const pend = ativos.filter((b) => b.status !== "confirmada");
  const conf = ativos.filter((b) => b.status === "confirmada");
  const show = tab === "pend" ? pend : tab === "conf" ? conf : feitosOf(list);
  const rate = async (b: Booking, n: number) => { try { await bookingAction(b.id, "avaliar", n); toast("Obrigado pela avaliação", true); load(); } catch (e) { toast((e as Error).message); } };
  const fmt = (b: Booking) => new Date(b.startsAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", " às");

  return (
    <Screen kind="tab" title="Meus serviços" sub="Seus horários e o que você já fez">
      {meReady && !me ? <NeedLogin what="seus horários" /> : (
        <div className="pad sect">
          <div className="row">
            <button className="chip" aria-pressed={tab === "pend"} onClick={() => setTab("pend")}>Pendentes{pend.length ? ` (${pend.length})` : ""}</button>
            <button className="chip" aria-pressed={tab === "conf"} onClick={() => setTab("conf")}>Confirmados{conf.length ? ` (${conf.length})` : ""}</button>
            <button className="chip" aria-pressed={tab === "feitos"} onClick={() => setTab("feitos")}>Realizados</button>
          </div>
          <div className="list">
            {!list && <p className="loading">Carregando…</p>}
            {list && tab === "pend" && !pend.length && <><p className="empty">{conf.length ? "Nada pendente. Seus horários pagos estão em Confirmados." : "Nenhum horário marcado ainda."}</p>{!conf.length && <Link className="btn" href="/">Explorar serviços</Link>}</>}
            {list && tab === "conf" && !conf.length && <p className="empty">Nenhum horário confirmado ainda. A reserva aparece aqui quando a profissional confirma o Pix.</p>}
            {list && tab === "feitos" && !show.length && <p className="empty">Nada por aqui ainda.</p>}
            {show.map((b) => (
              <article key={b.id} className="card">
                <Link href={`/reserva/${b.id}`} className="head who">
                  <div className="av" aria-hidden="true">{ini(b.proName)}</div>
                  <div style={{ flex: 1 }}>
                    <h3>{b.serviceName}</h3>
                    <div className="meta">{b.proName} · {fmt(b)}</div>
                    <div className="meta">{b.location === "casa" ? "Na sua casa" : "No estúdio, " + b.proNeighborhood}</div>
                  </div>
                  <b>{brl(b.total)}</b>
                </Link>
                <div><span className={"status" + (["confirmada", "concluida"].includes(b.status) ? " verde" : " soft")}>{STATUS[b.status]}</span></div>
                {tab !== "feitos" && b.suggestedStartsAt && <p className="warn">{b.proName.split(" ")[0]} sugeriu outro horário. Abra para aceitar ou recusar.</p>}
                {b.status === "concluida" && (b.rating ? <div className="meta">Sua avaliação: <span className="star">{"★".repeat(b.rating)}</span>{"☆".repeat(5 - b.rating)}</div> : (
                  <div><p className="lbl">Avalie este serviço</p><div className="row">{[1, 2, 3, 4, 5].map((n) => <button key={n} className="chip" aria-label={`${n} estrelas`} onClick={() => rate(b, n)}>{n} ★</button>)}</div></div>
                ))}
                {tab !== "feitos" && <Link className="btn ghost" href={`/reserva/${b.id}`}>{b.status === "aguardando_pagamento" ? "Pagar com Pix" : b.status === "confirmada" ? "Ver detalhes e conversar" : "Ver detalhes"}</Link>}
              </article>
            ))}
          </div>
        </div>
      )}
    </Screen>
  );
}
