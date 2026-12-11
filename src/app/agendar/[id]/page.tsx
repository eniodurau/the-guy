"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import ProHead from "@/components/ProHead";
import Screen from "@/components/Screen";
import { ADICIONAIS, COMP, CORES, ESTILOS } from "@/lib/catalog";
import { createBooking, getBusy } from "@/lib/api";
import { brl, colorPrice, dayName, freeSlots, hhmm, kmTxt, next7, priceTxt, servicePrice, travelFee, type Busy } from "@/lib/rules";
import { useApp } from "@/lib/state";

export default function Page() {
  return <Suspense fallback={null}><Agendar /></Suspense>;
}

function Agendar() {
  const { id } = useParams<{ id: string }>();
  const q = useSearchParams();
  const router = useRouter();
  const { pros, addr, me, meReady, f, toast } = useApp();
  const p = pros?.find((x) => x.id === id);
  const first = p?.services.find((x) => x.id === q.get("s")) ?? p?.services[0];
  const [svcId, setSvcId] = useState<string | null>(null);
  const sv = p?.services.find((x) => x.id === (svcId ?? first?.id));
  const [local, setLocal] = useState<"estudio" | "casa">(f.dom ? "casa" : "estudio");
  const [d, setD] = useState<number | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [busy, setBusy] = useState<Busy[] | null>(null);
  const [o, setO] = useState({ cor: "salao", add: [] as string[], estilo: "Natural", lashCor: "Preto", comp: null as string | null, quim: "nao", obs: "" });
  const [sending, setSending] = useState(false);
  const days = useMemo(() => next7(), []);

  useEffect(() => {
    if (!p) return;
    getBusy(p.id, days[0], new Date(days[6].getTime() + 864e5)).then(setBusy).catch(() => setBusy([]));
  }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setO((x) => ({ ...x, cor: "salao", add: [], comp: null })); setSlot(null); if (sv && !sv.atHome) setLocal("estudio"); }, [sv?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pros) return <Screen kind="back" title="Agendar" nav={false}><p className="loading">Carregando…</p></Screen>;
  if (!p || !sv) return <Screen kind="back" title="Agendar" nav={false}><p className="empty">Serviço não encontrado.</p></Screen>;

  const svcs = p.services.filter((x) => x.category === sv.category);
  const slotsOf = (i: number) => (busy ? freeSlots(p, days[i], sv.duration, busy, local === "casa") : []);
  const dayIdx = d ?? days.findIndex((_, i) => slotsOf(i).some((s) => s.free));
  const fee = p.home ? travelFee(p, addr?.neighborhood) : null;
  const okCasa = !!fee && !fee.out;
  const price = servicePrice(sv, o);
  const tot = price + (local === "casa" && fee && !fee.out ? fee.v : 0);
  const needComp = sv.priceFrom && !o.comp;
  const can = slot != null && dayIdx >= 0 && (local !== "casa" || okCasa) && !needComp;

  function det() {
    const x: string[] = [];
    if (sv!.category === "unhas") { x.push("Cor: " + (o.cor === "salao" ? "escolho no salão" : o.cor)); if (o.add.length) x.push(o.add.join(", ")); }
    if (sv!.category === "cilios" && sv!.name !== "Lash lifting") x.push(`Estilo ${o.estilo}, fios ${o.lashCor.toLowerCase()}`);
    if (sv!.priceFrom && o.comp) x.push("Cabelo " + COMP.find((c) => c.k === o.comp)!.n.toLowerCase() + (o.quim === "sim" ? ", com química" : "") + ", valor estimado");
    return x.join(" · ");
  }
  async function book() {
    if (!me) return router.push(`/entrar?next=${encodeURIComponent(location.pathname + location.search)}`);
    if (local === "casa" && !addr) return toast("Adicione seu endereço na tela inicial");
    setSending(true);
    try {
      const day = days[dayIdx];
      const starts = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, slot!);
      const bid = await createBooking({
        serviceId: sv!.id, proId: p!.id, startsAt: starts.toISOString(), location: local, addressId: local === "casa" ? addr!.id : null,
        options: { comp: o.comp, add: o.add, cor: o.cor, estilo: o.estilo, lashCor: o.lashCor, quim: o.quim }, details: det(), notes: o.obs,
      });
      router.push(`/reserva/${bid}?nova=1`);
    } catch (e) { toast((e as Error).message); setSending(false); }
  }
  const ch = (on: boolean, label: string, click: () => void, dis?: boolean) => <button className="chip" aria-pressed={on} onClick={click} disabled={dis}>{label}</button>;

  return (
    <Screen kind="back" title={p.name} nav={false} cat={sv.category}>
      <div className="pad sect">
        <ProHead p={p} />
        <div>
          <p className="lbl">Serviço</p>
          <div className="list">
            {svcs.map((x) => (
              <label key={x.id} className="opt">
                <input type="radio" name="svc" checked={x.id === sv.id} onChange={() => setSvcId(x.id)} />
                <span className="grow">{x.name}<br /><small className="meta">{x.duration} min · {x.atHome ? "também a domicílio" : "só no estúdio"}</small></span>
                <b>{priceTxt(x)}</b>
              </label>
            ))}
          </div>
        </div>
        {sv.atHome && p.home && (
          <>
            <div>
              <p className="lbl">Onde</p>
              <div className="row">
                {ch(local === "estudio", `No estúdio (${p.neighborhood})`, () => { setLocal("estudio"); setSlot(null); })}
                {ch(local === "casa", "Na minha casa" + (okCasa ? ` (+ ${brl(fee.v)})` : fee?.out ? " (fora da área)" : ""), () => { setLocal("casa"); setSlot(null); }, !!fee?.out)}
              </div>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {!addr ? <>Para atendimento em casa, <Link className="lnk" href="/">adicione seu endereço</Link>. Deslocamento a partir de {brl(p.home.base)}.</>
                : fee?.out ? <>Seu endereço no {addr.neighborhood} fica a cerca de {kmTxt(fee.k)} do {p.neighborhood}. {p.name} atende em casa até {p.home.radius} km.</>
                : fee ? <>Deslocamento até {addr.street} ({addr.neighborhood}): {brl(p.home.base)} + {brl(p.home.perKm)} por km × {kmTxt(fee.k)} = <b>{brl(fee.v)}</b>. Distância aproximada a partir do {p.neighborhood}.</>
                : <>Ainda não calculamos a distância até o seu bairro.</>}
            </p>
          </>
        )}

        {sv.category === "unhas" && (
          <>
            <div>
              <p className="lbl">Cor do esmalte</p>
              <div className="row" style={{ alignItems: "center" }}>
                {ch(o.cor === "salao", "Decido no salão", () => setO({ ...o, cor: "salao" }))}
                {p.colors.map((k) => <button key={k} className="swatch" aria-pressed={o.cor === k} aria-label={k} title={k} style={{ background: CORES.find((c) => c.n === k)?.h }} onClick={() => setO({ ...o, cor: k })} />)}
              </div>
              <p className="meta" style={{ margin: "6px 0 0" }}>{o.cor === "salao" ? `${p.name} tem ${p.colors.length} cores. Toque numa cor ou decida no salão.` : <>Cor escolhida: <b>{o.cor}</b>. A cor na tela é aproximada.</>}</p>
            </div>
            <div>
              <p className="lbl">Adicionais</p>
              <div className="row">{ADICIONAIS.map(([n, v]) => <span key={n}>{ch(o.add.includes(n), `${n} + ${brl(v)}`, () => setO({ ...o, add: o.add.includes(n) ? o.add.filter((x) => x !== n) : [...o.add, n] }))}</span>)}</div>
            </div>
          </>
        )}
        {sv.category === "cilios" && sv.name !== "Lash lifting" && (
          <>
            <div>
              <p className="lbl">Estilo</p>
              <div className="styles">{ESTILOS.map((e) => <button key={e.n} className="sty" aria-pressed={o.estilo === e.n} onClick={() => setO({ ...o, estilo: e.n })}><b>{e.n}</b><small>{e.d}</small></button>)}</div>
            </div>
            <div><p className="lbl">Cor dos fios</p><div className="row">{["Preto", "Marrom"].map((c) => <span key={c}>{ch(o.lashCor === c, c, () => setO({ ...o, lashCor: c }))}</span>)}</div></div>
          </>
        )}
        {sv.priceFrom && (
          <>
            <div><p className="lbl">Comprimento do cabelo</p><div className="row">{COMP.map((c) => <span key={c.k}>{ch(o.comp === c.k, `${c.n} (${c.d}) · ${brl(colorPrice(sv, c.k))}`, () => setO({ ...o, comp: c.k }))}</span>)}</div></div>
            <div><p className="lbl">Tem química no cabelo? (progressiva, descoloração ou tintura)</p><div className="row">{ch(o.quim === "nao", "Não", () => setO({ ...o, quim: "nao" }))}{ch(o.quim === "sim", "Sim", () => setO({ ...o, quim: "sim" }))}</div></div>
            <p className="warn">Preço estimado pelo comprimento. A profissional confirma o valor final até 12 horas antes. Se ficar maior, você decide se aceita, e recusar não custa nada{o.quim === "sim" ? ", e com química pode pedir um teste de mecha" : ""}.</p>
          </>
        )}
        <div>
          <p className="lbl"><label htmlFor="obs">Observações para a profissional</label></p>
          <textarea id="obs" rows={2} value={o.obs} onChange={(e) => setO({ ...o, obs: e.target.value })} placeholder="Ex.: unhas curtas, tenho alergia a algum produto…" />
        </div>

        <div>
          <p className="lbl">Dia</p>
          <div className="days">
            {days.map((day, i) => {
              const free = slotsOf(i).some((s) => s.free);
              return <button key={i} className="day" aria-pressed={dayIdx === i} disabled={!free} onClick={() => { setD(i); setSlot(null); }}><small>{dayName(day)}</small><b>{day.getDate()}</b><small>{busy ? (free ? "livre" : p.hours[day.getDay()] ? "lotado" : "folga") : "…"}</small></button>;
            })}
          </div>
        </div>
        <div>
          <p className="lbl">Horários livres</p>
          <p className="meta" style={{ margin: "0 0 8px" }}>Cada horário já reserva os {sv.duration} min do serviço.</p>
          <div className="slots">
            {!busy ? <p className="meta">Carregando agenda…</p> : dayIdx < 0 ? <p className="meta">Sem horários nos próximos 7 dias.</p> :
              slotsOf(dayIdx).map((s) => <button key={s.min} className="slot" aria-pressed={slot === s.min} disabled={!s.free} aria-label={s.free ? undefined : hhmm(s.min) + " ocupado"} onClick={() => setSlot(s.min)}>{hhmm(s.min)}</button>)}
          </div>
        </div>
        <p className="meta" style={{ margin: 0 }}><b>Pagamento:</b> por Pix, direto para {p.name}, depois de reservar.</p>
        <p className="meta" style={{ margin: 0 }}><b>Cancelamento:</b> grátis até 24 horas antes. Depois disso, a profissional fica com 30% do serviço. Se você não comparecer (15 min de tolerância), ela fica com 50% do serviço e o deslocamento.</p>
        {meReady && !me && <p className="warn">Para reservar, você vai entrar com Google ou e-mail. É rapidinho.</p>}
      </div>
      <div className="bar">
        <div className="sum">{slot != null && dayIdx >= 0 ? <><b>{brl(tot)}</b>{sv.name} · {dayName(days[dayIdx])} {hhmm(slot)} às {hhmm(slot + sv.duration)}</> : <span className="meta">Escolha serviço, dia e horário</span>}</div>
        <button className="btn" disabled={!can || sending} onClick={book}>{sending ? "Reservando…" : "Reservar"}</button>
      </div>
    </Screen>
  );
}
