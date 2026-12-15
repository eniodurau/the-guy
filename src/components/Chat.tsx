"use client";
// Chat interno da reserva (no lugar do WhatsApp). Abre quando a profissional confirma o Pix;
// a primeira mensagem é o endereço completo, enviado pelo banco. Atualiza sozinho a cada poucos segundos.
// Vários serviços marcados juntos (mesmo grupo) são um pedido só: uma conversa para todos.
import { useCallback, useEffect, useRef, useState } from "react";
import { chatAberto, chatDoPedido, getMessagesOf, marcarChatVisto, sendMessage, unirConversa } from "@/lib/api";
import { useApp } from "@/lib/state";
import type { Booking, ChatMsg } from "@/lib/types";

const hora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");

export default function Chat({ b: b0, quem, grupo }: { b: Booking; quem: "cliente" | "profissional"; grupo?: Booking[] }) {
  const pedido = grupo?.length ? grupo : [b0];
  const b = chatDoPedido(pedido); // onde a mensagem nova é gravada
  const ids = pedido.map((x) => x.id).sort().join(",");
  const { me, toast } = useApp();
  const [msgs, setMsgs] = useState<ChatMsg[] | null>(null);
  const [txt, setTxt] = useState("");
  const [enviando, setEnviando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const outro = quem === "cliente" ? b.proName.split(" ")[0] : (b.clientName.split(" ")[0] || "Cliente");
  const aberto = pedido.some(chatAberto);

  const load = useCallback(() => getMessagesOf(ids.split(",")).then((r) => setMsgs(unirConversa(r))).catch(() => setMsgs((m) => m ?? [])), [ids]);
  useEffect(() => {
    load();
    if (!aberto) return;
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 6000);
    return () => clearInterval(t);
  }, [load, aberto]);
  const n = msgs?.length ?? 0;
  const ultima = msgs?.[n - 1]?.at;
  useEffect(() => { if (ultima && me) for (const id of ids.split(",")) marcarChatVisto(me.id, id, ultima); }, [me, ids, ultima]); // apareceu na tela = lida (apaga o aviso do balão)
  useEffect(() => { if (n) fim.current?.scrollIntoView({ block: "nearest" }); }, [n]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txt.trim() || enviando) return;
    setEnviando(true);
    try { await sendMessage(b.id, txt, quem); setTxt(""); await load(); } catch (err) { toast((err as Error).message); }
    setEnviando(false);
  };

  return (
    <section className="chat" aria-label={`Conversa com ${outro}`}>
      <div className="chat-hd"><b>Conversa com {outro}</b>{aberto && <small className="meta">só vocês veem</small>}</div>
      <div className="chat-msgs" aria-live="polite">
        {!msgs && <p className="loading">Carregando…</p>}
        {msgs && !msgs.length && <p className="meta chat-vazio">{aberto ? "Nenhuma mensagem ainda." : "O chat abre quando o Pix for confirmado."}</p>}
        {msgs?.map((m) => m.sender === "sistema"
          ? <p key={m.id} className="chat-aviso">{m.body}</p>
          : (
            <div key={m.id} className={"msg" + (m.sender === quem ? " eu" : "") + (m.kind === "endereco" ? " end" : "")}>
              {m.kind === "endereco" && <small className="msg-tag">Endereço completo</small>}
              <span>{m.body}</span>
              <small className="msg-hora">{m.sender === quem ? "Você" : outro} · {hora(m.at)}</small>
            </div>
          ))}
        <div ref={fim} />
      </div>
      {aberto ? (
        <form className="chat-form" onSubmit={enviar}>
          <textarea aria-label="Mensagem" value={txt} onChange={(e) => setTxt(e.target.value)} maxLength={1000} rows={1} placeholder={`Escreva para ${outro}…`}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }} />
          <button className="btn" disabled={!txt.trim() || enviando}>Enviar</button>
        </form>
      ) : msgs && msgs.length > 0 && <p className="meta chat-vazio">Conversa encerrada.</p>}
    </section>
  );
}
