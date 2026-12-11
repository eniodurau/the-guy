"use client";
import QRCode from "qrcode";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Icon from "@/components/Icon";
import Screen from "@/components/Screen";
import { answerSuggestion, bookingAction, getBooking, getBookingStudioAddress } from "@/lib/api";
import { OK } from "@/lib/icons";
import { brl, cancelFee, dayName, pixPayload, waLink } from "@/lib/rules";
import { useApp } from "@/lib/state";
import { STATUS } from "@/lib/status";
import type { Booking } from "@/lib/types";

const quando = (b: Booking, iso = b.startsAt) => { const d = new Date(iso); return `${dayName(d)}, ${d.toLocaleDateString("pt-BR")} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`; };

export default function Reserva() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useApp();
  const [b, setB] = useState<Booking | null | undefined>(undefined);
  const [qr, setQr] = useState<string | null>(null);
  const [conf, setConf] = useState(false);
  const [estudio, setEstudio] = useState<string | null>(null);
  const load = useCallback(() => getBooking(id).then(setB).catch(() => setB(null)), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (b?.status === "confirmada" && b.location === "estudio") getBookingStudioAddress(b.id).then(setEstudio); else setEstudio(null); }, [b?.id, b?.status, b?.location]);
  const pix = b?.pixKey ? pixPayload(b.pixKey, b.pixName || b.proName, b.total, "TG" + b.id.replace(/-/g, "").slice(0, 20)) : null;
  useEffect(() => { if (pix) QRCode.toDataURL(pix, { margin: 1, width: 440 }).then(setQr); }, [pix]);

  if (b === undefined) return <Screen kind="back" title="Reserva"><p className="loading">Carregando…</p></Screen>;
  if (!b) return <Screen kind="back" title="Reserva"><p className="empty">Reserva não encontrada. <Link className="lnk" href="/servicos">Ver meus serviços</Link></p></Screen>;

  const act = async (a: Parameters<typeof bookingAction>[1], msg: string) => {
    try { await bookingAction(b.id, a); toast(msg); setConf(false); load(); } catch (e) { toast((e as Error).message); }
  };
  const responder = async (aceitar: boolean) => {
    try { await answerSuggestion(b.id, aceitar); toast(aceitar ? "Horário trocado" : "Mantido o horário de antes"); load(); } catch (e) { toast((e as Error).message); }
  };
  const copy = async () => { await navigator.clipboard.writeText(pix!); toast("Código Pix copiado"); };
  const resumo = `Oi, ${b.proName}! Reservei pelo The Guy: ${b.serviceName}, ${quando(b)}, ${b.location === "casa" ? "na minha casa (" + b.addressText + ")" : "no estúdio"}. Total ${brl(b.total)}.`;
  const multa = cancelFee(b.startsAt, b.servicePrice, b.fromSuggestion);
  const paid = ["pagamento_informado", "confirmada"].includes(b.status);
  const ativa = ["aguardando_valor", "aguardando_aceite", "aguardando_pagamento", "pagamento_informado", "confirmada"].includes(b.status);

  return (
    <Screen kind="back" title="Sua reserva" back="/servicos">
      <div className="pad sect">
        <div className="ok" style={{ padding: "16px 0 0" }}>
          {b.status === "confirmada" && <Icon svg={OK} />}
          <span className={"status" + (b.status === "confirmada" ? "" : " soft")}>{STATUS[b.status]}</span>
          <h2>{b.serviceName} com {b.proName}</h2>
          <p style={{ margin: 0 }}>{quando(b)}<br />{b.location === "casa" ? `Na sua casa: ${b.addressText}` : estudio ? `No estúdio: ${estudio}` : `No estúdio, ${b.proNeighborhood}`}</p>
          {b.location === "estudio" && !estudio && ativa && <p className="meta" style={{ margin: 0 }}>O endereço completo aparece aqui quando a reserva for confirmada.</p>}
          {b.details && <p className="meta" style={{ margin: 0 }}>{b.details}</p>}
        </div>
        <div className="card">
          <div className="svc" style={{ borderTop: 0 }}><span>Serviço</span><span className="p">{brl(b.servicePrice)}</span></div>
          {b.travelFee > 0 && <div className="svc"><span>Deslocamento</span><span className="p">{brl(b.travelFee)}</span></div>}
          <div className="svc"><b>Total</b><b>{brl(b.total)}</b></div>
        </div>

        {ativa && b.suggestedStartsAt && (
          <div className="card">
            <b>{b.proName} sugeriu outro horário: {quando(b, b.suggestedStartsAt)}</b>
            <p className="meta" style={{ margin: 0 }}>Se aceitar, você pode cancelar sem custo até 4 horas antes. Se recusar, fica o horário de antes ({quando(b)}).</p>
            <button className="btn" onClick={() => responder(true)}>Aceitar novo horário</button>
            <button className="btn ghost" onClick={() => responder(false)}>Manter o horário de antes</button>
          </div>
        )}
        {b.status === "aguardando_valor" && <p className="warn">O valor é uma estimativa. {b.proName} confirma o valor final até 12 horas antes. Se ficar igual ou menor, o Pix é liberado aqui. Se ficar maior, você aceita ou recusa sem custo.</p>}
        {b.status === "aguardando_aceite" && (
          <div className="card">
            <b>{b.proName} confirmou o valor final: {brl(b.servicePrice)}</b>
            <p className="meta" style={{ margin: 0 }}>Ficou maior que a estimativa. Se recusar, a reserva é cancelada sem custo.</p>
            <button className="btn" onClick={() => act("aceitar_valor", "Valor aceito")}>Aceitar {brl(b.total)}</button>
            <button className="btn ghost" onClick={() => act("recusar_valor", "Reserva cancelada sem custo")}>Recusar e cancelar</button>
          </div>
        )}
        {b.status === "aguardando_pagamento" && (
          <div className="card pix">
            <b>Pague {brl(b.total)} por Pix para {b.pixName || b.proName}</b>
            {pix ? (
              <>
                {qr && <img src={qr} alt="QR Code do Pix" />}
                <div className="code">{pix}</div>
                <button className="btn full" onClick={copy}>Copiar Pix copia e cola</button>
                <p className="meta" style={{ margin: 0, textAlign: "center" }}>Chave: {b.pixKey}. O dinheiro vai direto para a profissional.</p>
                <button className="btn ghost full" onClick={() => act("informar_pagamento", "Avisamos a profissional")}>Já paguei</button>
              </>
            ) : <p className="meta">A profissional ainda não cadastrou a chave Pix. Combine pelo WhatsApp.</p>}
          </div>
        )}
        {b.status === "pagamento_informado" && <p className="warn">Você avisou que pagou. Assim que {b.proName} confirmar que recebeu, o horário fica confirmado.</p>}

        <a className="btn ghost" href={waLink(b.proWhatsapp, resumo)} target="_blank" rel="noreferrer">Mandar mensagem no WhatsApp</a>

        {ativa && (!conf ? <button className="link" onClick={() => setConf(true)}>Cancelar horário</button> : (
          <div className="card">
            <p className="warn">{paid && multa ? `Faltam menos de ${b.fromSuggestion ? 4 : 24} horas. ${b.proName} fica com 30% do serviço (${brl(multa)}) e devolve ${brl(b.total - multa)} por Pix, com o deslocamento.` : paid ? `Sem custo: ${b.proName} devolve ${brl(b.total)} por Pix.` : "Sem custo: você ainda não pagou nada."}</p>
            <button className="btn" onClick={() => act("cancelar", "Horário cancelado")}>Confirmar cancelamento</button>
            <button className="btn ghost" onClick={() => setConf(false)}>Manter horário</button>
          </div>
        ))}
        {b.cancelFee > 0 && <p className="meta" style={{ margin: 0 }}>Multa: {brl(b.cancelFee)}.</p>}
      </div>
    </Screen>
  );
}
