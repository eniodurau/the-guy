"use client";
// Balão redondo da tela inicial: leva às conversas e mostra quantas mensagens novas chegaram.
// Confere a cada 20 segundos com o app aberto (e quando a pessoa volta para ele).
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Icon from "./Icon";
import { mensagensNovas, type MsgNova } from "@/lib/api";
import { BALAO } from "@/lib/icons";
import { useApp } from "@/lib/state";

export default function ChatFab() {
  const { me } = useApp();
  const [novas, setNovas] = useState<MsgNova[]>([]);
  const conferir = useCallback(() => {
    if (me && document.visibilityState === "visible") mensagensNovas(me).then(setNovas).catch(() => {});
  }, [me]);
  useEffect(() => {
    if (!me) { setNovas([]); return; }
    conferir();
    const t = setInterval(conferir, 20000);
    window.addEventListener("theguy-chat-visto", conferir);
    document.addEventListener("visibilitychange", conferir);
    return () => { clearInterval(t); window.removeEventListener("theguy-chat-visto", conferir); document.removeEventListener("visibilitychange", conferir); };
  }, [me, conferir]);
  if (!me) return null;

  const n = novas.length;
  const reservas = [...new Set(novas.map((x) => x.bookingId))];
  // uma conversa só: abre direto nela; várias: a lista de reservas confirmadas (cliente) ou o painel (profissional)
  const href = reservas.length === 1
    ? (novas[0].quem === "cliente" ? `/reserva/${reservas[0]}` : `/painel?chat=${reservas[0]}`)
    : novas.some((x) => x.quem === "cliente") ? "/servicos?aba=confirmados"
    : n || me.proId ? "/painel" : "/servicos?aba=confirmados";
  return (
    <Link href={href} className={"chat-fab" + (n ? " novo" : "")} aria-label={n ? `${n} ${n === 1 ? "mensagem nova" : "mensagens novas"}` : "Conversas"}>
      <Icon svg={BALAO} />
      {n > 0 && <span className="badge" aria-hidden="true">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}
