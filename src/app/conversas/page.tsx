"use client";
// Conversas: todas as conversas das reservas (como cliente e, para a profissional, com as clientes dela).
// O balão da tela inicial abre esta tela. Tocar numa conversa abre o chat aqui mesmo.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Chat from "@/components/Chat";
import NeedLogin from "@/components/NeedLogin";
import Screen from "@/components/Screen";
import { contaNovas, getBooking, getMessagesOf, groupBookings, juntarPedidos, myBookings, proBookings, temChat, unirConversa } from "@/lib/api";
import { ini } from "@/lib/rules";
import { useApp } from "@/lib/state";
import type { Booking, ChatMsg } from "@/lib/types";

type Quem = "cliente" | "profissional";
/** Uma conversa por pedido: vários serviços marcados juntos (g) dividem o mesmo chat. */
type Conv = { b: Booking; g: Booking[]; quem: Quem; ultima: ChatMsg | null; novas: number };

const hora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");
const dia = (b: Booking) => new Date(b.startsAt).toLocaleDateString("pt-BR");
const quando = (b: Booking) => new Date(b.startsAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", " às");
const servicos = (g: Booking[]) => g.map((x) => x.serviceName).join(" + ");
const outro = (c: { b: Booking; quem: Quem }) => (c.quem === "cliente" ? c.b.proName : c.b.clientName || "Cliente");

export default function Page() { return <Suspense fallback={null}><Conversas /></Suspense>; }

function Conversas() {
  const { me, meReady } = useApp();
  const router = useRouter();
  const qs = useSearchParams();
  const aberta = qs.get("c"), papel = (qs.get("como") === "profissional" ? "profissional" : "cliente") as Quem;
  const [lista, setLista] = useState<Conv[] | null>(null);

  useEffect(() => {
    if (!me || aberta) return;
    let vivo = true;
    (async () => {
      const [minhas, daPro] = await Promise.all([
        myBookings().catch(() => [] as Booking[]),
        me.proId ? proBookings(me.proId).catch(() => [] as Booking[]) : Promise.resolve([] as Booking[]),
      ]);
      const pedidos = (l: Booking[], quem: Quem) => juntarPedidos(l.filter(temChat)).map((g) => ({ b: g[0], g, quem }));
      const base = [
        ...pedidos(minhas.filter((b) => !me.proId || b.proId !== me.proId), "cliente"),
        ...pedidos(daPro, "profissional"),
      ].sort((a, z) => z.b.startsAt.localeCompare(a.b.startsAt)).slice(0, 100); // os 100 pedidos mais recentes
      const todas = await getMessagesOf([...new Set(base.flatMap((c) => c.g.map((x) => x.id)))]).catch(() => ({} as Record<string, ChatMsg[]>));
      const cs = base.map((c) => {
        const msgs = unirConversa(Object.fromEntries(c.g.map((x) => [x.id, todas[x.id] ?? []])));
        return { ...c, ultima: msgs[msgs.length - 1] ?? null, novas: contaNovas(me.id, c.b.id, c.quem, msgs) };
      });
      const t = (c: Conv) => (c.ultima ? Date.parse(c.ultima.at) : Date.parse(c.b.startsAt));
      if (vivo) setLista(cs.sort((a, z) => t(z) - t(a)));
    })();
    return () => { vivo = false; };
  }, [me, aberta]);

  if (meReady && !me) return <Screen kind="back" title="Conversas" back="/"><NeedLogin what="suas conversas" /></Screen>;

  const c = aberta ? lista?.find((x) => x.g.some((y) => y.id === aberta) && x.quem === papel) : null;
  if (aberta) return <Aberta id={aberta} quem={papel} conv={c ?? null} />;

  return (
    <Screen kind="back" title="Conversas" back="/">
      <div className="pad">
        {!lista && <p className="loading">Carregando…</p>}
        {lista && !lista.length && (
          <>
            <p className="empty">Nenhuma conversa ainda. O chat com a profissional abre quando ela confirma o seu Pix.</p>
            <Link className="btn" href="/servicos">Ver meus serviços</Link>
          </>
        )}
        {lista && lista.length > 0 && (
          <div className="convs">
            {lista.map((x) => (
              <button key={x.quem + x.b.id} className={"conv" + (x.novas ? " nova" : "")} onClick={() => router.push(`/conversas?c=${x.b.id}&como=${x.quem}`)}>
                <div className="av" aria-hidden="true">{ini(outro(x))}</div>
                <div className="grow">
                  <div className="conv-top"><b>{outro(x)}</b>{x.ultima && <small>{hora(x.ultima.at)}</small>}</div>
                  <small className="meta">{servicos(x.g)} · {dia(x.b)}{x.quem === "profissional" ? " · sua cliente" : ""}</small>
                  <span className="conv-prev">{x.ultima ? (x.ultima.sender === x.quem ? "Você: " : "") + x.ultima.body : "Nenhuma mensagem ainda."}</span>
                </div>
                {x.novas > 0 && <span className="conv-n" aria-label={`${x.novas} novas`}>{x.novas}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </Screen>
  );
}

/** Uma conversa aberta: resumo da reserva em cima e o chat. */
function Aberta({ id, quem, conv }: { id: string; quem: Quem; conv: Conv | null }) {
  const [b, setB] = useState<Booking | null | undefined>(conv?.b);
  const [g, setG] = useState<Booking[]>(conv?.g ?? []);
  useEffect(() => {
    if (conv) return;
    getBooking(id).then(async (x) => {
      const gr = x?.grupo ? await groupBookings(x.grupo).catch(() => [x]) : x ? [x] : [];
      setG(gr); setB(gr[0] ?? null);
    }).catch(() => setB(null));
  }, [id, conv]);
  const nome = b ? outro({ b, quem }).split(" ")[0] : "";
  return (
    <Screen kind="back" title={b ? `Conversa com ${nome}` : "Conversa"} back="/conversas">
      <div className="pad sect">
        {b === undefined && <p className="loading">Carregando…</p>}
        {b === null && <p className="empty">Não achei essa conversa.</p>}
        {b && (
          <>
            <div className="conv-info">
              <div><b>{servicos(g.length ? g : [b])}</b><div className="meta">{quando(b)} · {b.location === "casa" ? (quem === "cliente" ? "na sua casa" : "na casa da cliente") : `no estúdio, ${b.proNeighborhood}`}</div></div>
              <Link className="chip" href={quem === "cliente" ? `/reserva/${b.id}` : `/painel?chat=${b.id}`}>Ver reserva</Link>
            </div>
            <Chat b={b} grupo={g.length > 1 ? g : undefined} quem={quem} />
          </>
        )}
      </div>
    </Screen>
  );
}
