"use client";
// Depois do horário, a cliente confirma que o serviço foi feito do jeito certo e avalia de 0 a 5 estrelas.
// Se não foi, abre uma reclamação (comentário obrigatório) e a equipe do The Guy analisa.
import { useState } from "react";
import { avaliarServico, faltaConfirmar } from "@/lib/api";
import { useApp } from "@/lib/state";
import type { Booking } from "@/lib/types";

export default function Avaliar({ b, onDone }: { b: Booking; onDone: () => void }) {
  const { toast } = useApp();
  // "não compareceu" marcado pela profissional: a cliente só pode contestar (reclamação)
  const faltou = b.status === "nao_compareceu";
  const [ok, setOk] = useState<boolean | null>(faltou ? false : null);
  const [nota, setNota] = useState<number | null>(null);
  const [txt, setTxt] = useState("");
  const [busy, setBusy] = useState(false);
  const nome = b.proName.split(" ")[0];

  const enviar = async () => {
    if (nota == null) return toast("Escolha de 0 a 5 estrelas");
    setBusy(true);
    try {
      await avaliarServico(b.id, ok!, nota, txt);
      toast(ok ? "Obrigado! Serviço confirmado e avaliado." : "Recebemos sua reclamação. A equipe do The Guy vai analisar.", !!ok);
      onDone();
    } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="avaliar">
      {ok === null ? (
        <>
          <b>{faltaConfirmar(b) ? `Seu horário com ${nome} já passou. O serviço foi feito do jeito certo?` : `${nome} marcou o atendimento como feito. Deu tudo certo?`}</b>
          <p className="meta" style={{ margin: 0 }}>{faltaConfirmar(b) ? `Confirme para ${nome} receber. ` : ""}Se algo deu errado, conte para a gente.</p>
          <button className="btn" onClick={() => setOk(true)}>Sim, deu tudo certo</button>
          <button className="btn ghost" onClick={() => setOk(false)}>Não, tive um problema</button>
        </>
      ) : (
        <>
          <b>{ok ? `Como foi com ${nome}?` : faltou ? `${nome} marcou que você não compareceu. Se não foi assim, conte o que aconteceu` : "Sentimos muito. Conte o que aconteceu"}</b>
          <div className="estrelas" role="radiogroup" aria-label="Nota de 0 a 5 estrelas">
            <button type="button" className="zero" role="radio" aria-checked={nota === 0} onClick={() => setNota(0)}>0</button>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={nota === n} aria-label={`${n} ${n > 1 ? "estrelas" : "estrela"}`}
                className={nota != null && n <= nota ? "on" : ""} onClick={() => setNota(n)}>★</button>
            ))}
          </div>
          <p className="meta" style={{ margin: 0 }}>{nota == null ? "Toque para dar de 0 a 5 estrelas" : `${nota} de 5 estrelas`}</p>
          <label className="form" style={{ gap: 6 }}>
            <span className="lbl" style={{ margin: 0 }}>{ok ? "Comentário (aparece no perfil dela, com seu primeiro nome)" : "Sua reclamação (só a equipe do The Guy vê)"}</span>
            <textarea value={txt} maxLength={600} onChange={(e) => setTxt(e.target.value)} placeholder={ok ? "Opcional" : "O que não saiu como combinado?"} />
          </label>
          <button className="btn" disabled={busy} onClick={enviar}>{ok ? "Confirmar e avaliar" : "Enviar reclamação"}</button>
          {!faltou && <button className="link" onClick={() => { setOk(null); setNota(null); }}>Voltar</button>}
        </>
      )}
    </div>
  );
}
