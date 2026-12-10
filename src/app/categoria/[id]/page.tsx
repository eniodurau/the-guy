"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Filters from "@/components/Filters";
import Icon from "@/components/Icon";
import ProHead from "@/components/ProHead";
import Screen from "@/components/Screen";
import { cat } from "@/lib/catalog";
import { catPros, matched, nextOpen, openTxt } from "@/lib/filter";
import { HOUSE } from "@/lib/icons";
import { brl, feeTxt, priceTxt } from "@/lib/rules";
import { useApp } from "@/lib/state";

export default function Categoria() {
  const { id } = useParams<{ id: string }>();
  const c = cat(id);
  const { pros, f, addr } = useApp();
  const [subs, setSubs] = useState<string[]>([]);
  const [sort, setSort] = useState<"preco" | "nota" | "hora">("preco");
  const all = useMemo(() => (pros ?? []).flatMap((p) => p.services.filter((x) => x.category === c.id && (!subs.length || subs.includes(x.name))).map((x) => x.price)), [pros, subs, c.id]);
  const mn = all.length ? Math.min(...all) : 0, mx = all.length ? Math.max(...all) : 0;
  const [lo, setLo] = useState(0), [hi, setHi] = useState(0);
  useEffect(() => { setLo(mn); setHi(mx); }, [mn, mx]);

  const list = (pros ? catPros(pros, c.id, f, addr?.neighborhood) : [])
    .map((p) => {
      let s = matched(p, c.id, f, addr?.neighborhood);
      if (subs.length) { if (!subs.every((n) => s.some((x) => x.name === n))) return null; s = s.filter((x) => subs.includes(x.name)); }
      s = s.filter((x) => x.price >= lo && x.price <= hi).sort((a, b) => a.price - b.price);
      return s.length ? { p, s, n: nextOpen(p, f)! } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort(sort === "nota" ? (a, b) => b.p.rating - a.p.rating : sort === "hora" ? (a, b) => a.n.day.getTime() + a.n.min * 6e4 - (b.n.day.getTime() + b.n.min * 6e4) : (a, b) => a.s[0].price - b.s[0].price);

  return (
    <Screen kind="back" title={c.nome} back="/" cat={c.id}>
      <div className="pad sect">
        <Filters />
        <div>
          <p className="lbl">Tipo de serviço</p>
          <div className="row">
            {c.subs.map((n) => <button key={n} className="chip" aria-pressed={subs.includes(n)} onClick={() => setSubs(subs.includes(n) ? subs.filter((x) => x !== n) : [...subs, n])}>{n}</button>)}
          </div>
        </div>
        <div>
          <p className="lbl">Faixa de preço: {brl(lo)} – {brl(hi)}</p>
          <div className="rng">
            <label htmlFor="lo">Mínimo</label><input type="range" id="lo" min={mn} max={mx} value={lo} onChange={(e) => setLo(Math.min(+e.target.value, hi))} />
            <label htmlFor="hi">Máximo</label><input type="range" id="hi" min={mn} max={mx} value={hi} onChange={(e) => setHi(Math.max(+e.target.value, lo))} />
          </div>
        </div>
        <div>
          <p className="lbl"><label htmlFor="sort">Ordenar por</label></p>
          <select id="sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="preco">Menor preço</option><option value="nota">Melhor avaliação</option><option value="hora">Horário mais cedo</option>
          </select>
        </div>
        <h2>{list.length} {list.length === 1 ? "profissional" : "profissionais"}</h2>
        <div className="list">
          {!pros && <p className="loading">Carregando…</p>}
          {pros && !list.length && <p className="empty">Ninguém com esses filtros. Tente outro dia, outra região ou amplie a faixa de preço.</p>}
          {list.map(({ p, s, n }) => (
            <article key={p.id} className="card">
              <ProHead p={p} />
              {p.home && p.services.some((x) => x.category === c.id && x.atHome) && (
                <div><span className="badge"><Icon svg={HOUSE} />Atende a domicílio · {feeTxt(p, addr?.neighborhood)}</span></div>
              )}
              <div>
                {s.map((x) => (
                  <div key={x.id} className="svc">
                    <span>{x.name} <small>· {x.duration} min{x.atHome && <> · <span className="badge" style={{ padding: "1px 7px" }}><Icon svg={HOUSE} />em casa</span></>}</small></span>
                    <span className="p">{priceTxt(x)}</span>
                  </div>
                ))}
              </div>
              <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                <span className="next">Agenda aberta: {openTxt(n)}</span>
                <Link className="btn" href={`/agendar/${p.id}?s=${s[0].id}`}>Ver agenda</Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </Screen>
  );
}
