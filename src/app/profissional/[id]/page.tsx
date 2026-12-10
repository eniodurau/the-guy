"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import Icon from "@/components/Icon";
import ProHead from "@/components/ProHead";
import Screen from "@/components/Screen";
import { CATS, CORES } from "@/lib/catalog";
import { nextOpen, openTxt } from "@/lib/filter";
import { HOUSE, IC } from "@/lib/icons";
import { brl, DIAS, feeTxt, hhmm, priceTxt } from "@/lib/rules";
import { useApp } from "@/lib/state";

export default function Perfil() {
  const { id } = useParams<{ id: string }>();
  const { pros, addr, f } = useApp();
  const p = pros?.find((x) => x.id === id);
  if (!pros) return <Screen kind="back" title="Profissional"><p className="loading">Carregando…</p></Screen>;
  if (!p) return <Screen kind="back" title="Profissional"><p className="empty">Profissional não encontrada.</p></Screen>;
  const cs = CATS.filter((c) => p.services.some((x) => x.category === c.id));
  const pr = p.services.map((x) => x.price);
  const open = p.hours.map((h, d) => (h ? d : -1)).filter((d) => d >= 0);
  const h0 = p.hours.find(Boolean)!;
  const folga = DIAS.filter((_, d) => !open.includes(d));
  const n = nextOpen(p, { ...f, dia: "qualquer", per: "qualquer" });
  return (
    <Screen kind="back" title={p.name} nav={false}>
      <div className="pad sect">
        <ProHead p={p} big link={false} />
        <div className="card">
          <div>
            <p className="lbl" style={{ margin: 0 }}>Atendimento</p>
            No estúdio, no {p.neighborhood}
            {p.home ? (
              <><br /><span className="badge"><Icon svg={HOUSE} />Também atende em casa, até {p.home.radius} km</span><div className="meta">{feeTxt(p, addr?.neighborhood)}</div></>
            ) : <div className="meta">Não atende a domicílio</div>}
          </div>
          <div>
            <p className="lbl" style={{ margin: 0 }}>Horário</p>
            Das {hhmm(h0[0])} às {hhmm(h0[1])}{folga.length ? ` · folga ${folga.length > 1 ? "aos" : "no"} ${folga.join(" e ")}` : ""}
            {n && <div className="meta">Agenda aberta a partir de {openTxt(n).toLowerCase()}</div>}
          </div>
        </div>
        {p.colors.length > 0 && (
          <div>
            <p className="lbl">Cores de esmalte disponíveis</p>
            <div className="row">{p.colors.map((k) => { const c = CORES.find((x) => x.n === k); return <span key={k} className="mini" title={k} style={{ background: c?.h ?? "#ccc" }} />; })}</div>
          </div>
        )}
        <h2>{p.services.length} serviços</h2>
        <p className="meta" style={{ margin: 0 }}>{cs.length} {cs.length === 1 ? "categoria" : "categorias"} · de {brl(Math.min(...pr))} a {brl(Math.max(...pr))}</p>
        {cs.map((c) => (
          <div key={c.id}>
            <div className="cathd"><Icon svg={IC[c.id]} /><h3>{c.nome}</h3></div>
            {p.services.filter((x) => x.category === c.id).map((x) => (
              <div key={x.id} className="pp-svc">
                <div className="grow">{x.name}<br /><small className="meta">{x.duration} min · {x.atHome ? <span className="badge" style={{ padding: "1px 7px" }}><Icon svg={HOUSE} />em casa</span> : "só no estúdio"}</small></div>
                <b style={{ whiteSpace: "nowrap" }}>{priceTxt(x)}</b>
                <Link className="btn" href={`/agendar/${p.id}?s=${x.id}`}>Agendar</Link>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Screen>
  );
}
