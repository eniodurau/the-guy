"use client";
import Link from "next/link";
import { useState } from "react";
import Filters from "@/components/Filters";
import Icon from "@/components/Icon";
import Screen from "@/components/Screen";
import { CATS, POP } from "@/lib/catalog";
import { matched, nextOpen, openTxt, regOk } from "@/lib/filter";
import { CHEV, LUPA } from "@/lib/icons";
import { brl, ini, norm, nota, priceTxt } from "@/lib/rules";
import { useApp } from "@/lib/state";

export default function Buscar() {
  const { pros, f, addr } = useApp();
  const [q, setQ] = useState("");
  const [bcat, setBcat] = useState<string>("todos");
  const [sort, setSort] = useState<"preco" | "nota">("preco");
  const all = (pros ?? []).flatMap((p) => (regOk(p, f) && nextOpen(p, f) ? CATS.flatMap((c) => matched(p, c.id, f, addr?.neighborhood)) : []).map((x) => ({ p, x })))
    .filter((o) => bcat === "todos" || o.x.category === bcat);
  const w = norm(q.trim()).split(/\s+/).filter(Boolean);
  const res = w.length ? all.filter((o) => w.every((t) => norm(`${o.x.name} ${o.p.name} ${o.p.neighborhood} ${CATS.find((c) => c.id === o.x.category)?.nome}`).includes(t)))
    .sort(sort === "nota" ? (a, b) => b.p.rating - a.p.rating : (a, b) => a.x.price - b.x.price) : null;
  const cs = bcat === "todos" ? CATS : CATS.filter((c) => c.id === bcat);

  return (
    <Screen kind="tab" title="Buscar" sub="Todos os serviços, de todas as profissionais" cat={bcat === "todos" ? undefined : bcat}>
      <div className="pad sect">
        <label className="search" htmlFor="q"><Icon svg={LUPA} /><input id="q" type="search" placeholder="Francesinha, escova, depilação…" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" enterKeyHint="search" autoFocus /></label>
        <Filters />
        <div id="res">
          <div className="tabs" role="tablist" aria-label="Categorias">
            {[["todos", "Todos"], ...CATS.map((c) => [c.id, c.nome])].map(([k, l]) => <button key={k} className="tab" role="tab" aria-selected={bcat === k} onClick={() => setBcat(k)}>{l}</button>)}
          </div>
          {!res && (
            <>
              {bcat === "todos" && <div><p className="lbl">Buscas populares</p><div className="row">{POP.map((v) => <button key={v} className="chip" onClick={() => setQ(v)}>{v}</button>)}</div></div>}
              {cs.map((c) => (
                <div key={c.id}>
                  <h3 style={{ margin: "6px 0" }}>{c.nome}</h3>
                  {c.subs.map((n) => {
                    const ok = all.filter((o) => o.x.name === n && o.x.category === c.id);
                    const v = ok.map((o) => o.x.price);
                    return (
                      <button key={n} className="svcrow" onClick={() => setQ(n)}>
                        <span className="grow"><b>{n}</b><br /><small className="meta">{ok.length ? `${ok.length} ${ok.length === 1 ? "profissional" : "profissionais"}` : "Sem horário nesse filtro"}</small></span>
                        <span className="pr">{v.length ? (ok[0].x.priceFrom ? "a partir de " + brl(Math.min(...v)) : brl(Math.min(...v)) + (Math.max(...v) > Math.min(...v) ? " – " + brl(Math.max(...v)) : "")) : ""}</span>
                        <Icon svg={CHEV} />
                      </button>
                    );
                  })}
                </div>
              ))}
            </>
          )}
          {res && (
            <>
              <div><p className="lbl"><label htmlFor="sortB">Ordenar por</label></p><select id="sortB" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="preco">Menor preço</option><option value="nota">Melhor avaliação</option></select></div>
              <p className="lbl">{res.length} {res.length === 1 ? "resultado" : "resultados"}</p>
              {!res.length && <p className="empty">Nada encontrado para “{q}”. Tente outra palavra, como “gel” ou “escova”, ou mude os filtros.</p>}
              <div className="list">
                {res.map(({ p, x }) => (
                  <Link key={x.id} className="res" href={`/agendar/${p.id}?s=${x.id}`}>
                    <div className="av" aria-hidden="true">{ini(p.name)}</div>
                    <span className="grow"><b>{x.name}</b><br /><small className="meta">{p.name} · {p.neighborhood} · ★ {nota(p.rating)} · {openTxt(nextOpen(p, f)!)}</small></span>
                    <b className="p">{priceTxt(x)}</b>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </Screen>
  );
}
