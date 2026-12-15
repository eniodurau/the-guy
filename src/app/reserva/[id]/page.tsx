"use client";
import QRCode from "qrcode";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Avaliar from "@/components/Avaliar";
import Chat from "@/components/Chat";
import Icon from "@/components/Icon";
import Screen from "@/components/Screen";
import { answerSuggestion, bookingAction, faltaConfirmar, getBooking, getBookingAddress, getBookingPix, groupBookings, podeAvaliar, temChat } from "@/lib/api";
import { OK } from "@/lib/icons";
import { brl, cancelFee, dayName, distKm, pixMostrar, pixPayload } from "@/lib/rules";
import { useApp } from "@/lib/state";
import { STATUS } from "@/lib/status";
import type { Booking } from "@/lib/types";

const quando = (b: Booking, iso = b.startsAt) => { const d = new Date(iso); return `${dayName(d)}, ${d.toLocaleDateString("pt-BR")} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`; };

export default function Reserva() {
  const { id } = useParams<{ id: string }>();
  const { toast, addr } = useApp();
  const [b, setB] = useState<Booking | null | undefined>(undefined);
  const [qr, setQr] = useState<string | null>(null);
  const [conf, setConf] = useState(false);
  const [casa, setCasa] = useState<string | null>(null);
  const [grupo, setGrupo] = useState<Booking[]>([]);
  const [chave, setChave] = useState<{ key: string; name: string | null } | null | undefined>(undefined);
  const load = useCallback(() => getBooking(id).then((x) => {
    setB(x);
    if (x?.grupo) groupBookings(x.grupo).then(setGrupo).catch(() => setGrupo([])); else setGrupo([]);
  }).catch(() => setB(null)), [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (b?.location === "casa") getBookingAddress(b).then(setCasa); else setCasa(null); }, [b?.id, b?.location]); // eslint-disable-line react-hooks/exhaustive-deps
  // a chave Pix só vem do banco enquanto a reserva espera o pagamento
  useEffect(() => { if (b?.status === "aguardando_pagamento") { setChave(undefined); getBookingPix(b).then(setChave); } else setChave(null); }, [b?.id, b?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  // vários serviços feitos juntos: os que estão esperando o Pix são pagos de uma vez só
  const aPagar = grupo.filter((x) => x.status === "aguardando_pagamento");
  const juntos = b?.status === "aguardando_pagamento" && aPagar.length > 1;
  const valorPix = juntos ? aPagar.reduce((t, x) => t + x.total, 0) : b?.total ?? 0;
  const txid = "TG" + ((juntos ? b?.grupo : b?.id) ?? "").replace(/-/g, "").slice(0, 20);
  const pix = chave ? pixPayload(chave.key, chave.name || b?.proName || "", valorPix, txid) : null;
  useEffect(() => { if (pix) QRCode.toDataURL(pix, { margin: 1, width: 440 }).then(setQr); }, [pix]);

  if (b === undefined) return <Screen kind="back" title="Reserva"><p className="loading">Carregando…</p></Screen>;
  if (!b) return <Screen kind="back" title="Reserva"><p className="empty">Reserva não encontrada. <Link className="lnk" href="/servicos">Ver meus serviços</Link></p></Screen>;

  const act = async (a: Parameters<typeof bookingAction>[1], msg: string) => {
    try { await bookingAction(b.id, a); toast(msg, a === "aceitar_valor"); setConf(false); load(); } catch (e) { toast((e as Error).message); }
  };
  const responder = async (aceitar: boolean) => {
    try { await answerSuggestion(b.id, aceitar); toast(aceitar ? "Horário trocado" : "Mantido o horário de antes"); load(); } catch (e) { toast((e as Error).message); }
  };
  const copy = async () => { await navigator.clipboard.writeText(pix!); toast("Código Pix copiado", true); };
  const copyKey = async () => { await navigator.clipboard.writeText(chave!.key); toast("Chave Pix copiada", true); };
  const pagar = async () => {
    try {
      for (const x of juntos ? aPagar : [b]) await bookingAction(x.id, "informar_pagamento");
      toast("Avisamos " + b.proName.split(" ")[0], true); load();
    } catch (e) { toast((e as Error).message); load(); }
  };
  // bairro do estúdio e distância até o endereço escolhido pela cliente (o endereço completo chega no chat depois do Pix)
  const km = addr ? distKm(b.proNeighborhood, addr.neighborhood) : null;
  const ondeEstudio = `No estúdio, ${b.proNeighborhood}` + (km ? ` · cerca de ${String(km).replace(".", ",")} km de você` : "");
  const multa = cancelFee(b.startsAt, b.servicePrice, b.fromSuggestion);
  const paid = ["pagamento_informado", "confirmada"].includes(b.status);
  const ativa = ["aguardando_valor", "aguardando_aceite", "aguardando_pagamento", "pagamento_informado", "confirmada"].includes(b.status);

  return (
    <Screen kind="back" title="Sua reserva" back="/servicos">
      <div className="pad sect">
        <div className="ok" style={{ padding: "16px 0 0" }}>
          {b.status === "confirmada" && <Icon svg={OK} />}
          <span className={"status" + (b.status === "confirmada" ? " verde" : " soft")}>{STATUS[b.status]}</span>
          <h2>{b.serviceName} com {b.proName}</h2>
          <p style={{ margin: 0 }}>{quando(b)}<br />{b.location === "casa" ? `Na sua casa: ${casa ?? b.neighborhood ?? ""}` : ondeEstudio}</p>
          {b.location === "estudio" && ativa && b.status !== "confirmada" && <p className="meta" style={{ margin: 0 }}>O endereço completo do estúdio chega no chat quando {b.proName.split(" ")[0]} confirmar o Pix.</p>}
          {b.details && <p className="meta" style={{ margin: 0 }}>{b.details}</p>}
        </div>
        {grupo.length > 1 && (
          <div className="card grupo-lista">
            <b>Reserva com {grupo.length} serviços</b>
            {grupo.map((x) => (
              <Link key={x.id} href={`/reserva/${x.id}`} className="svc" aria-current={x.id === b.id ? "page" : undefined} style={{ borderTop: 0 }}>
                <span className="grow">{x.id === b.id ? <b>{x.serviceName}</b> : x.serviceName}<br /><small className="meta">{quando(x)} · {STATUS[x.status]}</small></span>
                <span className="p">{brl(x.total)}</span>
              </Link>
            ))}
            <p className="meta" style={{ margin: 0 }}>É um pedido só: um Pix e uma conversa com {b.proName.split(" ")[0]}. Cada serviço tem o próprio status e pode ser cancelado separado.{grupo.some((x) => x.location === "casa" && x.travelFee === 0) ? " Os seguidos em casa pagam o deslocamento uma vez só." : ""}</p>
          </div>
        )}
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
            <b>Pague {brl(valorPix)} por Pix para {chave?.name || b.proName}{juntos ? ` (os ${aPagar.length} serviços juntos)` : ""}</b>
            {pix ? (
              <>
                <div className="pix-chave">
                  <small>Chave Pix de {chave?.name || b.proName}</small>
                  <b>{pixMostrar(chave!.key)}</b>
                  <button className="chip" onClick={copyKey}>Copiar chave</button>
                </div>
                {qr && <img src={qr} alt="QR Code do Pix" />}
                <div className="code">{pix}</div>
                <button className="btn full" onClick={copy}>Copiar Pix copia e cola</button>
                <p className="meta" style={{ margin: 0, textAlign: "center" }}>O dinheiro vai direto para a profissional. Depois de pagar, toque em “Já paguei”.</p>
                <button className="btn ghost full" onClick={pagar}>Já paguei</button>
              </>
            ) : chave === undefined ? <p className="loading">Carregando a chave Pix…</p> : <p className="meta">{b.proName.split(" ")[0]} ainda não cadastrou a chave Pix. Tente de novo mais tarde ou fale com o suporte.</p>}
          </div>
        )}
        {b.status === "pagamento_informado" && <p className="warn">Pagamento enviado. Assim que {b.proName.split(" ")[0]} confirmar que recebeu o Pix, a reserva passa a aparecer na aba <b>Confirmados</b> em Meus serviços, e o chat abre aqui com o endereço completo.</p>}

        {podeAvaliar(b) && <div className="card"><Avaliar b={b} onDone={load} /></div>}
        {b.rating != null && <p className="meta" style={{ margin: 0 }}>Sua avaliação: <span className="star">{"★".repeat(b.rating)}</span>{"☆".repeat(5 - b.rating)}{b.reviewComment ? ` · “${b.reviewComment}”` : ""}</p>}
        {b.status === "em_analise" && <p className="warn">Recebemos sua reclamação. A equipe do The Guy vai analisar e responder pelo suporte.</p>}
        {b.status === "reembolsada" && <p className="warn">Sua reclamação foi aceita: {b.proName.split(" ")[0]} devolve {brl(b.total)} por Pix.</p>}

        {(grupo.length > 1 ? grupo : [b]).some(temChat) && <Chat b={b} grupo={grupo.length > 1 ? grupo : undefined} quem="cliente" />}

        {ativa && !faltaConfirmar(b) && (!conf ? <button className="link" onClick={() => setConf(true)}>Cancelar horário</button> : (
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
