"use client";
import Link from "next/link";
import AddressBox from "@/components/AddressBox";
import ChatFab from "@/components/ChatFab";
import Filters from "@/components/Filters";
import Icon from "@/components/Icon";
import Screen from "@/components/Screen";
import { CATS } from "@/lib/catalog";
import { catPros, matched } from "@/lib/filter";
import { LUPA, WORDMARK } from "@/lib/icons";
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
        {/* faixas empilhadas nas cores da paleta, uma por categoria (igual ao layout) */}
        <div className="bands">
          {CATS.map((c) => {
            const ps = pros ? catPros(pros, c.id, f, addr?.neighborhood) : [];
            const v = ps.flatMap((p) => matched(p, c.id, f, addr?.neighborhood).map((x) => x.price));
            return (
              <Link key={c.id} href={`/categoria/${c.id}`} className={`spot c-${c.id}`}>
                <b>{c.nome}</b>
                <small>{ps.length} {ps.length === 1 ? "profissional" : "profissionais"} · {!pros ? "…" : v.length ? "desde " + brl(Math.min(...v)) : "sem horário"}</small>
              </Link>
            );
          })}
        </div>
        <footer className="sign"><Icon svg={WORDMARK} /><p>Beleza em Curitiba, com agenda aberta.</p></footer>
      </div>
      <ChatFab />
    </Screen>
  );
}
