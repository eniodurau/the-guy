"use client";
// Excluir a própria conta (LGPD). Pede para digitar EXCLUIR antes de apagar.
import { useRouter } from "next/navigation";
import { useState } from "react";
import NeedLogin from "@/components/NeedLogin";
import Screen from "@/components/Screen";
import { deleteMyAccount } from "@/lib/api";
import { useApp } from "@/lib/state";

export default function Excluir() {
  const { me, meReady, toast } = useApp();
  const router = useRouter();
  const [txt, setTxt] = useState("");
  const [busy, setBusy] = useState(false);
  if (meReady && !me) return <Screen kind="back" title="Excluir conta" back="/perfil/dados"><NeedLogin what="sua conta" /></Screen>;
  const ok = txt.trim().toUpperCase() === "EXCLUIR";
  const excluir = async () => {
    setBusy(true);
    try { await deleteMyAccount(me?.proId ?? null); toast("Sua conta foi excluída"); router.replace("/"); }
    catch (e) { toast((e as Error).message); setBusy(false); }
  };
  return (
    <Screen kind="back" title="Excluir conta" back="/perfil/dados">
      <div className="pad sect">
        <h2 style={{ margin: 0 }}>Excluir minha conta</h2>
        <div className="card">
          <b>O que é apagado</b>
          <ul className="benef" style={{ margin: 0 }}>
            <li>Seu login, nome, celular, CPF e endereços</li>
            {me?.proId && <li>Seu perfil de profissional: foto, descrição, fotos dos serviços, horários e chave Pix. Você some da busca.</li>}
            <li>Pedidos de parceira</li>
          </ul>
          <b>O que fica, sem seu nome</b>
          <p className="meta" style={{ margin: 0 }}>As reservas já feitas continuam guardadas sem nome, endereço nem observações, porque são registro de pagamento e comissão.</p>
        </div>
        <p className="warn">Não dá para desfazer. Se você tiver reserva em andamento, cancele ou conclua antes. Fotos já vistas podem continuar no cache de quem abriu seu perfil por um tempo.</p>
        <div className="form">
          <label>Digite EXCLUIR para confirmar<input value={txt} onChange={(e) => setTxt(e.target.value)} autoComplete="off" autoCapitalize="characters" /></label>
          <button className="btn" disabled={!ok || busy} onClick={excluir}>{busy ? "Excluindo…" : "Excluir minha conta"}</button>
        </div>
      </div>
    </Screen>
  );
}
