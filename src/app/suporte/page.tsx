"use client";
import Screen from "@/components/Screen";
import { FAQ, SUPORTE_WHATSAPP } from "@/lib/catalog";
import { waLink } from "@/lib/rules";

export default function Suporte() {
  return (
    <Screen kind="back" title="Suporte" back="/perfil">
      <div className="pad sect">
        <h2>Como podemos ajudar?</h2>
        {FAQ.map(([q, a]) => <details key={q} className="faq"><summary>{q}</summary><p style={{ margin: 0 }}>{a}</p></details>)}
        <div className="card">
          <b>Fale com a gente</b>
          <p className="meta" style={{ margin: 0 }}>Atendimento de segunda a sábado, das 9h às 18h.</p>
          {SUPORTE_WHATSAPP ? <a className="btn ghost" href={waLink(SUPORTE_WHATSAPP, "Oi! Preciso de ajuda com o The Guy.")} target="_blank" rel="noreferrer">Chamar no WhatsApp</a>
            : <p className="meta" style={{ margin: 0 }}>WhatsApp do suporte: em breve.</p>}
        </div>
      </div>
    </Screen>
  );
}
