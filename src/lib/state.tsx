"use client";
// Estado compartilhado entre as telas: filtros, endereço escolhido e conta.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { getAddresses, getMe, getPros, onAuthChange, type Me } from "./api";
import { concluirCadastro } from "./cadastro";
import type { Address, Pro } from "./types";

export type Filters = { reg: string; dom: boolean; dia: "qualquer" | number; per: "qualquer" | "manha" | "tarde" | "noite" };
type Ctx = {
  me: Me; meReady: boolean; pros: Pro[] | null; prosError: string | null;
  addresses: Address[]; addrId: string | null; addr: Address | null; setAddrId: (id: string | null) => void; reloadAddresses: () => Promise<void>;
  f: Filters; setF: (p: Partial<Filters>) => void; toast: (m: string, bom?: boolean) => void;
};
const C = createContext<Ctx | null>(null);
export const useApp = () => useContext(C)!;

export function AppProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me>(null);
  const [meReady, setMeReady] = useState(false);
  const [pros, setPros] = useState<Pro[] | null>(null);
  const [prosError, setProsError] = useState<string | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addrId, setAddrIdS] = useState<string | null>(null);
  const [f, setFS] = useState<Filters>({ reg: "Todas", dom: false, dia: "qualquer", per: "qualquer" });
  const [msg, setMsg] = useState<{ m: string; bom: boolean } | null>(null);

  const reloadAddresses = useCallback(async () => {
    const list = await getAddresses().catch(() => []);
    setAddresses(list);
    setAddrIdS((cur) => {
      const keep = cur && list.some((a) => a.id === cur) ? cur : localStorage.getItem("theguy-addr");
      return list.find((a) => a.id === keep)?.id ?? list[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    const loadPros = () => getPros().then(setPros).catch((e) => setProsError(String(e.message ?? e)));
    loadPros();
    window.addEventListener("theguy-pros", loadPros);
    const refresh = () => getMe().then((m) => {
      setMe(m); setMeReady(true);
      if (m) {
        concluirCadastro().catch(() => false).then((novo) => { reloadAddresses(); if (novo) getMe().then(setMe); });
        const next = sessionStorage.getItem("theguy-next"); // volta para a tela de onde a pessoa foi entrar
        if (next) { sessionStorage.removeItem("theguy-next"); if (location.pathname !== next) location.assign(next); }
      } else setAddresses([]);
    });
    refresh();
    const off = onAuthChange(refresh);
    return () => { off(); window.removeEventListener("theguy-pros", loadPros); };
  }, [reloadAddresses]);

  const addr = addresses.find((a) => a.id === addrId) ?? null;
  useEffect(() => { if (addr) setFS((x) => (x.reg === "Todas" ? { ...x, reg: addr.neighborhood } : x)); }, [addr?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const setAddrId = (id: string | null) => { setAddrIdS(id); if (id) localStorage.setItem("theguy-addr", id); const a = addresses.find((x) => x.id === id); if (a) setFS((x) => ({ ...x, reg: a.neighborhood })); };
  const setF = (p: Partial<Filters>) => setFS((x) => ({ ...x, ...p }));
  // bom = confirmação (fica verde); sem ele, aviso ou erro
  const toast = (m: string, bom = false) => { const x = { m, bom }; setMsg(x); setTimeout(() => setMsg((cur) => (cur === x ? null : cur)), 2600); };

  return (
    <C.Provider value={{ me, meReady, pros, prosError, addresses, addrId, addr, setAddrId, reloadAddresses, f, setF, toast }}>
      {children}
      {msg && <div className={"toast" + (msg.bom ? " bom" : "")} role="status">{msg.m}</div>}
    </C.Provider>
  );
}
