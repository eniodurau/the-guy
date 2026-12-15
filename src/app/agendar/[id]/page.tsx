"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Fragment, Suspense, useEffect, useMemo, useState } from "react";
import ProHead from "@/components/ProHead";
import Screen from "@/components/Screen";
import { ADICIONAIS, COMP, ESTILOS, cat } from "@/lib/catalog";
import { createBookings, getBusy } from "@/lib/api";
import { MAX_SERVICOS, brl, colorPrice, dayName, freeSlots, hhmm, kmTxt, next7, priceTxt, seguido, servicePrice, travelFee, type Busy } from "@/lib/rules";
import type { Service } from "@/lib/types";

type Opcoes = { add: string[]; estilo: string; lashCor: string; comp: string | null; quim: string; obs: string };
/** Um serviço já escolhido (vários serviços com a mesma profissional numa reserva só). */
type Item = { sv: Service; day: Date; slot: number; local: "estudio" | "casa"; o: Opcoes; details: string };
const inicio = (day: Date, slot: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, slot).getTime();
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
  const [o, setO] = useState<Opcoes>({ add: [], estilo: "Natural", lashCor: "Preto", comp: null, quim: "nao", obs: "" });
  const [cesta, setCesta] = useState<Item[]>([]);
  const [sending, setSending] = useState(false);
  const days = useMemo(() => next7(), []);

  useEffect(() => {
    if (!p) return;
    getBusy(p.id, days[0], new Date(days[6].getTime() + 864e5)).then(setBusy).catch(() => setBusy([]));
  }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setO((x) => ({ ...x, add: [], comp: null })); setSlot(null); if (sv && !sv.atHome) setLocal("estudio"); }, [sv?.id, cesta.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pros) return <Screen kind="back" title="Agendar" nav={false}><p className="loading">Carregando…</p></Screen>;
  if (!p || !sv) return <Screen kind="back" title="Agendar" nav={false}><p className="empty">Serviço não encontrado.</p></Screen>;

  // primeiro os serviços da categoria escolhida, depois os outros dessa profissional (ex.: unhas e depois cílios)
  const svcs = [...p.services.filter((x) => x.category === sv.category), ...p.services.filter((x) => x.category !== sv.category)];
  const temOutras = svcs.some((x) => x.category !== sv.category);
  // os serviços já escolhidos ocupam a agenda; no mesmo lugar, o próximo pode começar logo que o anterior termina
  const minhas: Busy[] = cesta.map((x) => ({ start: inicio(x.day, x.slot), end: inicio(x.day, x.slot) + x.sv.duration * 60000, casa: x.local === "casa", meu: true }));
  const slotsOf = (i: number) => (busy ? freeSlots(p, days[i], sv.duration, [...busy, ...minhas], local === "casa") : []);
  const dayIdx = d ?? days.findIndex((_, i) => slotsOf(i).some((s) => s.free));
  const fee = p.home ? travelFee(p, addr?.neighborhood) : null;
  const okCasa = !!fee && !fee.out;
  const needComp = sv.priceFrom && !o.comp;
  const can = slot != null && dayIdx >= 0 && (local !== "casa" || okCasa) && !needComp;

  function det(s: Service, x: Opcoes) {
    const t: string[] = [];
    if (s.category === "unhas" && x.add.length) t.push(x.add.join(", "));
    if (s.category === "cilios" && s.name !== "Lash lifting") t.push(`Estilo ${x.estilo}, fios ${x.lashCor.toLowerCase()}`);
    if (s.priceFrom && x.comp) t.push("Cabelo " + COMP.find((c) => c.k === x.comp)!.n.toLowerCase() + (x.quim === "sim" ? ", com química" : "") + ", valor estimado");
    return t.join(" · ");
  }
  const atual: Item | null = can ? { sv, day: days[dayIdx], slot: slot!, local, o, details: det(sv, o) } : null;
  const itens = [...cesta, ...(atual ? [atual] : [])].sort((a, z) => inicio(a.day, a.slot) - inicio(z.day, z.slot));
  const tempos = itens.map((x) => ({ start: inicio(x.day, x.slot), end: inicio(x.day, x.slot) + x.sv.duration * 60000, casa: x.local === "casa" }));
  // deslocamento de cada serviço: em casa, cobrado uma vez quando os serviços são seguidos
  const feeOf = (x: Item) => (x.local === "casa" && fee && !fee.out && !seguido({ start: inicio(x.day, x.slot), casa: true }, tempos) ? fee.v : 0);
  const tot = itens.reduce((t, x) => t + servicePrice(x.sv, x.o) + feeOf(x), 0);
  const cheia = cesta.length + 1 >= MAX_SERVICOS;
  // horário que começa assim que o último serviço escolhido termina (mesmo dia e lugar)
  const ult = cesta.length ? cesta[cesta.length - 1] : null;
  const logoDepois = ult && dayIdx >= 0 && days[dayIdx].toDateString() === ult.day.toDateString() && ult.local === local
    ? slotsOf(dayIdx).find((s) => s.free && s.min === ult.slot + ult.sv.duration) : undefined;

  function adicionar() {
    if (!atual) return;
    setCesta([...cesta, atual]);
    setSlot(null);
    setO({ add: [], estilo: "Natural", lashCor: "Preto", comp: null, quim: "nao", obs: "" });
    const outro = svcs.find((x) => x.id !== sv!.id && ![...cesta, atual].some((c) => c.sv.id === x.id));
    if (outro) setSvcId(outro.id);
    toast(`${sv!.name} adicionado. Escolha o próximo serviço.`, true);
    scrollTo({ top: 0, behavior: "smooth" });
  }
  async function book() {
    if (!me) return router.push(`/entrar?next=${encodeURIComponent(location.pathname + location.search)}`);
    if (itens.some((x) => x.local === "casa") && !addr) return toast("Adicione seu endereço na tela inicial");
    setSending(true);
    try {
      const ids = await createBookings(itens.map((x) => ({
        serviceId: x.sv.id, proId: p!.id, startsAt: new Date(inicio(x.day, x.slot)).toISOString(), location: x.local, addressId: x.local === "casa" ? addr!.id : null,
        options: { comp: x.o.comp, add: x.o.add, estilo: x.o.estilo, lashCor: x.o.lashCor, quim: x.o.quim }, details: x.details, notes: x.o.obs,
      })));
      router.push(`/reserva/${ids[0]}?nova=1`);
    } catch (e) { toast((e as Error).message); setSending(false); }
  }
  const ch = (on: boolean, label: string, click: () => void, dis?: boolean) => <button className="chip" aria-pressed={on} onClick={click} disabled={dis}>{label}</button>;

  return (
    <Screen kind="back" title={p.name} nav={false} cat={sv.category}>
      <div className="pad sect">
        <ProHead p={p} />
        {cesta.length > 0 && (
          <div className="card cesta">
            <b>Seus serviços com {p.name.split(" ")[0]}</b>
            {cesta.map((x, i) => (
              <div key={i} className="svc">
                <span className="grow">{x.sv.name}<br /><small className="meta">{dayName(x.day)} {hhmm(x.slot)} às {hhmm(x.slot + x.sv.duration)} · {x.local === "casa" ? "em casa" : "no estúdio"}</small></span>
                <span className="p">{brl(servicePrice(x.sv, x.o))}</span>
                <button className="chip" aria-label={"Tirar " + x.sv.name} onClick={() => { setCesta(cesta.filter((_, j) => j !== i)); setSlot(null); }}>Tirar</button>
              </div>
            ))}
            <p className="meta" style={{ margin: 0 }}>{cheia ? `Dá para marcar até ${MAX_SERVICOS} serviços de uma vez.` : "Escolha o próximo serviço abaixo, ou toque em Reservar."}</p>
          </div>
        )}
        <div>
          <p className="lbl">{cesta.length ? "Próximo serviço" : "Serviço"}</p>
          <div className="list">
            {svcs.map((x, i) => (
              <Fragment key={x.id}>
              {temOutras && x.category !== svcs[i - 1]?.category && <p className="meta cat-tag">{cat(x.category).nome}</p>}
              <label className="opt">
                <input type="radio" name="svc" checked={x.id === sv.id} onChange={() => setSvcId(x.id)} />
                <span className="grow">{x.name}<br /><small className="meta">{x.duration} min · {x.atHome ? "também a domicílio" : "só no estúdio"}</small></span>
                <b>{priceTxt(x)}</b>
              </label>
              </Fragment>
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
          {logoDepois && <button className="chip seguido" aria-pressed={slot === logoDepois.min} onClick={() => setSlot(logoDepois.min)}>Logo depois de {ult!.sv.name.toLowerCase()}: {hhmm(logoDepois.min)}{local === "casa" ? " (sem novo deslocamento)" : ""}</button>}
          <div className="slots">
            {!busy ? <p className="meta">Carregando agenda…</p> : dayIdx < 0 ? <p className="meta">Sem horários nos próximos 7 dias.</p> :
              slotsOf(dayIdx).map((s) => <button key={s.min} className="slot" aria-pressed={slot === s.min} disabled={!s.free} aria-label={s.free ? undefined : hhmm(s.min) + " ocupado"} onClick={() => setSlot(s.min)}>{hhmm(s.min)}</button>)}
          </div>
        </div>
        {!cheia && <p className="meta" style={{ margin: 0 }}><b>Mais de um serviço?</b> Escolha este, toque em <b>+ Serviço</b> e marque o próximo com {p.name.split(" ")[0]}: seguido (ex.: pé e mão) ou em outro horário. No fim, uma reserva só e um Pix só.</p>}
        <p className="meta" style={{ margin: 0 }}><b>Pagamento:</b> por Pix, direto para {p.name}, depois de reservar.</p>
        <p className="meta" style={{ margin: 0 }}><b>Cancelamento:</b> grátis até 24 horas antes. Depois disso, a profissional fica com 30% do serviço. Se você não comparecer (15 min de tolerância), ela fica com 50% do serviço e o deslocamento.</p>
        {meReady && !me && <p className="warn">Para reservar, você vai entrar com Google ou e-mail. É rapidinho.</p>}
      </div>
      <div className="bar">
        <div className="sum">{itens.length > 1 ? <><b>{brl(tot)}</b>{itens.length} serviços com {p.name.split(" ")[0]}</>
          : itens.length ? <><b>{brl(tot)}</b>{itens[0].sv.name} · {dayName(itens[0].day)} {hhmm(itens[0].slot)} às {hhmm(itens[0].slot + itens[0].sv.duration)}</>
          : <span className="meta">Escolha serviço, dia e horário</span>}</div>
        {!cheia && <button className="btn ghost" disabled={!can || sending} onClick={adicionar} aria-label="Adicionar outro serviço">+ Serviço</button>}
        <button className="btn" disabled={!itens.length || sending} onClick={book}>{sending ? "Reservando…" : itens.length > 1 ? `Reservar ${itens.length}` : "Reservar"}</button>
      </div>
    </Screen>
  );
}
