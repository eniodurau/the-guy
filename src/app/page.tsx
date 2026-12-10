"use client";
import Link from "next/link";
import AddressBox from "@/components/AddressBox";
import Filters from "@/components/Filters";
import Icon from "@/components/Icon";
import Screen from "@/components/Screen";
import { CATS } from "@/lib/catalog";
import { catPros, matched } from "@/lib/filter";
import { IC, LUPA } from "@/lib/icons";
import { brl } from "@/lib/rules";
import { useApp } from "@/lib/state";

export default function Home() {
  const { me, pros, prosError, f, addr } = useApp();
  const first = me?.profile.name.split(" ")[0];
  return (
    <Screen kind="hello" title={first ? `Olá, ${first}` : "Olá"}>
      <div className="pad sect">
        <AddressBox />
        <Link className="search" href="/buscar" style={{ color: "var(--mut)", minHeight: 48 }}><Icon svg={LUPA} />Buscar serviço</Link>
        <Filters />
        <h2>O que você quer fazer?</h2>
        {prosError && <p className="err">Não deu para carregar as profissionais: {prosError}</p>}
        <div className="grid">
          {CATS.map((c, i) => {
            const ps = pros ? catPros(pros, c.id, f, addr?.neighborhood) : [];
            const v = ps.flatMap((p) => matched(p, c.id, f, addr?.neighborhood).map((x) => x.price));
            const pr = !pros ? "…" : v.length ? brl(Math.min(...v)) + " – " + brl(Math.max(...v)) : "Sem horário nesse filtro";
            return (
              <Link key={c.id} href={`/categoria/${c.id}`} className={`cat c-${c.id}${i === CATS.length - 1 ? " wide" : ""}`}>
                <Icon svg={IC[c.id]} />
                <div><b>{c.nome}</b><br /><span>{ps.length} {ps.length === 1 ? "profissional" : "profissionais"}</span></div>
                <span className="pr">{pr}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </Screen>
  );
}
