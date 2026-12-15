"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import Icon from "./Icon";
import Logo from "./Logo";
import { CASA, LISTA, LUPA, PESSOA } from "@/lib/icons";
import { DEMO } from "@/lib/supabase";

type Props = {
  children: ReactNode;
  /** "hello" = topo da home ("Olá, nome"); "tab" = título de aba; "back" = tela interna com Voltar */
  kind?: "hello" | "tab" | "back" | "plain";
  title?: string;
  sub?: string;
  back?: string;
  nav?: boolean;
  /** categoria da tela: pinta o topo e os botões com a cor dela (igual ao layout) */
  cat?: string;
};

const TABS = [
  { href: "/", label: "Início", icon: CASA, match: (p: string) => p === "/" || p.startsWith("/categoria") || p.startsWith("/conversas") },
  { href: "/buscar", label: "Buscar", icon: LUPA, match: (p: string) => p.startsWith("/buscar") },
  { href: "/servicos", label: "Serviços", icon: LISTA, match: (p: string) => p.startsWith("/servicos") || p.startsWith("/reserva") },
  { href: "/perfil", label: "Perfil", icon: PESSOA, match: (p: string) => p.startsWith("/perfil") || p.startsWith("/suporte") || p.startsWith("/parceira") || p.startsWith("/painel") },
];

export default function Screen({ children, kind = "tab", title = "", sub, back, nav = true, cat }: Props) {
  const path = usePathname();
  const router = useRouter();
  return (
    <div className="shell" data-cat={cat || undefined}>
      <header className="top">
        <div className="brand">
          {kind === "hello" && (
            <div className="hi"><Logo /><h1>{title}</h1></div>
          )}
          {kind === "tab" && (
            <div><h1>{title}</h1>{sub && <small>{sub}</small>}</div>
          )}
          {kind === "plain" && <h1 style={{ fontSize: 20 }}>{title}</h1>}
          {kind === "back" && (
            <>
              <button className="back" aria-label="Voltar" onClick={() => (back ? router.push(back) : history.length > 1 ? router.back() : router.push("/"))}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 4 6 10l6 6" /></svg>Voltar
              </button>
              <h1 style={{ fontSize: 18 }}>{title}</h1>
            </>
          )}
        </div>
      </header>
      {DEMO && <div className="demo">Modo demonstração: profissionais de exemplo e dados guardados só neste aparelho.</div>}
      <main>{children}</main>
      {nav && (
        <nav className="nav" aria-label="Navegação">
          {TABS.map((t) => (
            <Link key={t.href} href={t.href} aria-current={t.match(path) ? "page" : undefined}>
              <Icon svg={t.icon} />{t.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
