"use client";
// Painel da profissional: reservas (valor da coloração, Pix, chat com a cliente), perfil e serviços com fotos.
// Folgas e taxa de deslocamento: por enquanto a equipe ajusta pelo Supabase (próxima etapa).
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Chat from "@/components/Chat";
import NeedLogin from "@/components/NeedLogin";
import Horarios from "@/components/painel/Horarios";
import MeuPerfil from "@/components/painel/MeuPerfil";
import ServicosFotos from "@/components/painel/ServicosFotos";
import Screen from "@/components/Screen";
import { ACTIVE, bookingAction, commissionOf, CONFIRMA_H, juntarPedidos, podeSugerir, proBookings, suggestTime, temChat, type Acao } from "@/lib/api";
import { brl, distKm } from "@/lib/rules";
import { useApp } from "@/lib/state";
import { STATUS } from "@/lib/status";
import type { Booking } from "@/lib/types";

type Aba = "reservas" | "perfil" | "servicos" | "horarios";
const ABAS: [Aba, string][] = [["reservas", "Reservas"], ["perfil", "Meu perfil"], ["servicos", "Serviços e fotos"], ["horarios", "Horários"]];

export default function Page() { return <Suspense fallback={null}><Painel /></Suspense>; }

function Painel() {
  const { me, meReady, toast } = useApp();
  const router = useRouter();
  const qs = useSearchParams();
  const aba = (ABAS.find(([id]) => id === qs.get("aba"))?.[0] ?? "reservas") as Aba;
  const [list, setList] = useState<Booking[] | null>(null);
  const [tab, setTab] = useState<"pend" | "prox" | "hist">("pend");
  const [valor, setValor] = useState<Record<string, string>>({});
  const [sug, setSug] = useState<Record<string, string>>({}); // reserva → novo horário (datetime-local)
  const [chat, setChat] = useState<string | null>(null); // reserva com o chat aberto
  const load = () => me?.proId && proBookings(me.proId).then(setList).catch(() => setList([]));
  useEffect(() => { load(); }, [me?.proId]); // eslint-disable-line react-hooks/exhaustive-deps
  // vindo do balão de mensagens da tela inicial: abre a conversa dessa reserva
  const chatQs = qs.get("chat");
  useEffect(() => {
    const b = chatQs && list?.find((x) => x.id === chatQs);
    if (!b) return;
    router.replace("/painel"); // uma vez só: não reabre a cada atualização da lista
    setChat(b.id);
    setTab(b.status === "confirmada" ? "prox" : ACTIVE.includes(b.status) ? "pend" : "hist");
    const primeira = juntarPedidos(list ?? []).find((g) => g.some((x) => x.id === b.id))?.[0] ?? b; // pedido com vários serviços: o cartão leva o id do primeiro
    setTimeout(() => document.getElementById(`r-${primeira.id}`)?.scrollIntoView({ block: "start" }), 50);
  }, [chatQs, list]); // eslint-disable-line react-hooks/exhaustive-deps

  if (meReady && !me) return <Screen kind="back" title="Painel" back="/perfil"><NeedLogin what="seu painel" /></Screen>;
  if (me && !me.proId) return <Screen kind="back" title="Painel" back="/perfil"><p className="empty">Esta conta ainda não está ligada a um perfil de profissional. Fale com a equipe do The Guy.</p></Screen>;

  const act = async (b: Booking, a: Acao, v?: number) => {
    try { await bookingAction(b.id, a, v, "profissional"); toast("Feito", true); load(); } catch (e) { toast((e as Error).message); }
  };
  const pend = (list ?? []).filter((b) => ["aguardando_valor", "pagamento_informado", "aguardando_pagamento", "aguardando_aceite"].includes(b.status));
  const prox = (list ?? []).filter((b) => b.status === "confirmada");
  const hist = (list ?? []).filter((b) => !ACTIVE.includes(b.status));
  const show = tab === "pend" ? pend : tab === "prox" ? prox : hist;
  // vários serviços marcados juntos pela mesma cliente: o Pix chega de uma vez só
  const PIX = ["aguardando_pagamento", "pagamento_informado"];
  const doGrupo = (b: Booking) => (b.grupo ? (list ?? []).filter((x) => x.grupo === b.grupo) : [b]);
  const pixJunto = (b: Booking) => doGrupo(b).filter((x) => PIX.includes(x.status));
  const recebi = async (b: Booking) => {
    const g = PIX.includes(b.status) ? pixJunto(b) : [b];
    try { for (const x of g) await bookingAction(x.id, "confirmar_pagamento", undefined, "profissional"); toast(g.length > 1 ? `Pix dos ${g.length} serviços confirmado` : "Pix confirmado", true); } catch (e) { toast((e as Error).message); }
    load();
  };
  const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const mover = (b: Booking, min: number) => setSug({ ...sug, [b.id]: local(new Date(new Date(sug[b.id] || b.startsAt).getTime() + min * 60000)) });
  const sugerir = async (b: Booking) => {
    try { await suggestTime(b.id, new Date(sug[b.id])); toast("Sugestão enviada para a cliente", true); const n = { ...sug }; delete n[b.id]; setSug(n); load(); }
    catch (e) { toast((e as Error).message); }
  };
  const whenIso = (iso: string) => new Date(iso).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const when = (b: Booking) => new Date(b.startsAt).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  // antes do Pix a profissional vê só o bairro e a distância; o endereço completo chega pelo chat
  const meuBairro = (list ?? [])[0]?.proNeighborhood ?? "";
  const casaInfo = (b: Booking) => {
    const km = b.neighborhood && meuBairro ? distKm(meuBairro, b.neighborhood) : null;
    const onde = (b.neighborhood ?? "Bairro não informado") + (km ? ` · cerca de ${String(km).replace(".", ",")} km de você` : "");
    return onde + (temChat(b) ? " · endereço completo no chat" : " · endereço completo depois do Pix");
  };
  /** Um serviço do pedido: horário, valor, status e o que dá para fazer só com ele. */
  const servico = (b: Booking, junto: boolean) => (<>
    <div className="row" style={{ justifyContent: "space-between" }}><b>{b.serviceName}</b><b>{brl(b.total)}</b></div>
    <div className="meta">{when(b)}{junto ? "" : ` · ${b.clientName || "Cliente"} · ${b.location === "casa" ? "Em casa" : "No estúdio"}`}</div>
    {!junto && b.location === "casa" && <div className="meta">{casaInfo(b)}</div>}
    {b.details && <div className="meta">{b.details}</div>}
    {b.notes && <div className="meta">Obs.: {b.notes}</div>}
    <div><span className={"status" + (["confirmada", "concluida"].includes(b.status) ? " verde" : " soft")}>{STATUS[b.status]}</span></div>
    {b.status === "aguardando_valor" && (
      <div className="form">
        <label>Valor final do serviço (estimado {brl(b.servicePrice)})<input inputMode="decimal" value={valor[b.id] ?? ""} onChange={(e) => setValor({ ...valor, [b.id]: e.target.value })} placeholder={String(b.servicePrice)} /></label>
        <button className="btn" onClick={() => act(b, "confirmar_valor", Number((valor[b.id] || String(b.servicePrice)).replace(",", ".")))}>Confirmar valor</button>
        <p className="meta" style={{ margin: 0 }}>Igual ou menor confirma direto. Maior, a cliente precisa aceitar.</p>
      </div>
    )}
    {b.status === "confirmada" && new Date(b.startsAt) < new Date() && (() => {
      const semResposta = Date.now() - new Date(b.startsAt).getTime() > CONFIRMA_H * 36e5;
      return (<>
        <p className="warn">{semResposta ? `${b.clientName.split(" ")[0] || "A cliente"} não confirmou em ${CONFIRMA_H} horas. Se o atendimento foi feito, marque aqui.` : `Esperando ${b.clientName.split(" ")[0] || "a cliente"} confirmar no app que o serviço foi feito e avaliar.`}</p>
        <div className="row">
          {semResposta && <button className="btn" onClick={() => act(b, "concluir")}>Atendimento feito</button>}
          <button className="btn ghost" onClick={() => act(b, "nao_compareceu")}>Não compareceu</button>
        </div>
      </>);
    })()}
    {b.rating != null && !b.reclamacao && <div className="meta">Avaliação: <span className="star">{"★".repeat(b.rating)}</span>{"☆".repeat(5 - b.rating)}{b.reviewComment ? ` · “${b.reviewComment}”` : ""}</div>}
    {b.status === "em_analise" && <p className="warn">A cliente abriu uma reclamação sobre este atendimento. A equipe do The Guy vai falar com você antes de decidir.</p>}
    {b.suggestedStartsAt && ACTIVE.includes(b.status) && <p className="warn">Você sugeriu <b>{whenIso(b.suggestedStartsAt)}</b>. Esperando a cliente aceitar.</p>}
    {sug[b.id] != null && (
      <div className="form">
        <label>Novo horário<input type="datetime-local" step={600} value={sug[b.id]} onChange={(e) => setSug({ ...sug, [b.id]: e.target.value })} /></label>
        <div className="row"><button className="chip" onClick={() => mover(b, -10)}>10 min antes</button><button className="chip" onClick={() => mover(b, 10)}>10 min depois</button></div>
        <div className="row"><button className="btn" onClick={() => sugerir(b)}>Enviar sugestão</button><button className="btn ghost" onClick={() => { const n = { ...sug }; delete n[b.id]; setSug(n); }}>Voltar</button></div>
        <p className="meta" style={{ margin: 0 }}>A cliente aceita ou recusa. Se recusar, fica o horário de antes.</p>
      </div>
    )}
    {ACTIVE.includes(b.status) && (
      <div className="row">
        {podeSugerir(b) && sug[b.id] == null && <button className="chip" onClick={() => setSug({ ...sug, [b.id]: local(new Date(b.startsAt)) })}>Sugerir outro horário</button>}
        <button className="chip" onClick={() => act(b, b.status === "confirmada" ? "cancelar" : "recusar")}>{(b.status === "confirmada" ? "Cancelar" : "Recusar") + (junto ? " este" : "")}</button>
      </div>
    )}
  </>);
  const devido = hist.filter((b) => b.status === "concluida").reduce((t, b) => t + commissionOf(b.servicePrice), 0);

  const abas = (
    <div className="tabs main-tabs" role="tablist">
      {ABAS.map(([id, nome]) => <button key={id} className="main-tab" role="tab" aria-selected={aba === id} onClick={() => router.replace(id === "reservas" ? "/painel" : `/painel?aba=${id}`)}>{nome}</button>)}
    </div>
  );
  if (me?.proId && aba !== "reservas") return (
    <Screen kind="back" title="Painel da profissional" back="/perfil">
      {abas}
      <div className="pad">
        {aba === "perfil" ? <MeuPerfil proId={me.proId} onPreview={() => router.push(`/profissional/${me.proId}?previa=1`)} /> : aba === "horarios" ? <Horarios proId={me.proId} /> : <ServicosFotos proId={me.proId} />}
      </div>
    </Screen>
  );

  return (
    <Screen kind="back" title="Painel da profissional" back="/perfil">
      {abas}
      <div className="pad sect">
        <div className="row sub-tabs">
          <button className="chip" aria-pressed={tab === "pend"} onClick={() => setTab("pend")}>Pendentes{pend.length ? ` (${juntarPedidos(pend).length})` : ""}</button>
          <button className="chip" aria-pressed={tab === "prox"} onClick={() => setTab("prox")}>Confirmadas</button>
          <button className="chip" aria-pressed={tab === "hist"} onClick={() => setTab("hist")}>Histórico</button>
        </div>
        {tab === "hist" && devido > 0 && <p className="warn">Comissão do The Guy sobre atendimentos realizados: <b>{brl(devido)}</b> (15% do serviço, sem o deslocamento).</p>}
        <div className="list">
          {!list && <p className="loading">Carregando…</p>}
          {list && !show.length && <p className="empty">Nada por aqui.</p>}
          {juntarPedidos(show).map((g) => {
            const b = g[0], junto = g.length > 1;
            const pixG = g.filter((x) => PIX.includes(x.status));
            return (
              <article key={b.id} id={`r-${b.id}`} className="card">
                {junto ? (<>
                  <div className="row" style={{ justifyContent: "space-between" }}><b>Pedido com {g.length} serviços</b><b>{brl(g.reduce((t, x) => t + x.total, 0))}</b></div>
                  <div className="meta">{b.clientName || "Cliente"} · {b.location === "casa" ? "Em casa" : "No estúdio"}</div>
                  {b.location === "casa" && <div className="meta">{casaInfo(b)}</div>}
                  {g.map((x) => <div key={x.id} className="pedido-item">{servico(x, true)}</div>)}
                </>) : servico(b, false)}
                {pixG.length > 1
                  ? <button className="btn" onClick={() => recebi(pixG[0])}>Recebi o Pix de {brl(pixG.reduce((t, x) => t + x.total, 0))} ({pixG.length} serviços)</button>
                  : pixG.length === 1 && <button className="btn" onClick={() => act(pixG[0], "confirmar_pagamento")}>Recebi o Pix{junto ? ` de ${brl(pixG[0].total)} (${pixG[0].serviceName.toLowerCase()})` : ""}</button>}
                {g.some(temChat) && (g.some((x) => x.id === chat) ? <Chat b={b} grupo={g} quem="profissional" /> : <button className="btn ghost" onClick={() => setChat(b.id)}>Abrir conversa com {b.clientName.split(" ")[0] || "a cliente"}</button>)}
              </article>
            );
          })}
        </div>
      </div>
    </Screen>
  );
}
