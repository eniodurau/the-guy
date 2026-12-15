"use client";
// Cartão "Chave Pix para receber" do painel (aba Meu perfil). A cliente só vê a chave na hora de pagar uma reserva.
import { useState } from "react";
import { saveMyPix } from "@/lib/api";
import { maskCel, maskCpf } from "@/lib/cadastro";
import { PIX_TIPOS, pixMostrar, pixNormalizar, pixTipo, type PixTipo } from "@/lib/rules";
import { useApp } from "@/lib/state";

const maskCnpj = (v: string) => { const d = v.replace(/\D/g, "").slice(0, 14); return d.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2"); };
const DICA: Record<PixTipo, [string, string, "numeric" | "tel" | "email" | "text"]> = {
  cpf: ["000.000.000-00", "A cliente que for pagar uma reserva vê o seu CPF. Para não mostrar, use a chave aleatória.", "numeric"],
  cnpj: ["00.000.000/0000-00", "Se você tem MEI, pode usar o CNPJ.", "numeric"],
  celular: ["(41) 99999-9999", "A cliente que for pagar uma reserva vê o seu celular. Para não mostrar, use a chave aleatória.", "tel"],
  email: ["voce@email.com", "O mesmo e-mail cadastrado como chave no seu banco.", "email"],
  aleatoria: ["cole aqui a chave do seu banco", "Recomendada: não mostra seu CPF nem celular. Crie no app do seu banco, em Pix > Minhas chaves, e cole aqui.", "text"],
};

export default function ChavePix({ proId, chave, nome, sugestaoNome, onSalvo }: {
  proId: string; chave: string | null; nome: string | null; sugestaoNome: string; onSalvo: (chave: string | null) => void;
}) {
  const { toast } = useApp();
  const [tipo, setTipo] = useState<PixTipo>(chave ? pixTipo(chave) : "aleatoria");
  const [valor, setValor] = useState(chave ? pixMostrar(chave) : "");
  const [titular, setTitular] = useState(nome || sugestaoNome);
  const [salva, setSalva] = useState(chave);
  const [busy, setBusy] = useState(false);

  const digitar = (v: string) => setValor(tipo === "cpf" ? maskCpf(v) : tipo === "cnpj" ? maskCnpj(v) : tipo === "celular" ? maskCel(v.replace(/^\+?55(?=\d{11})/, "")) : v);
  const trocarTipo = (t: PixTipo) => { setTipo(t); setValor(""); };
  const salvar = async () => {
    const r = pixNormalizar(tipo, valor);
    if (!r.ok) return toast(r.erro);
    const n = titular.trim();
    if (n.length < 2) return toast("Coloque o nome do titular da conta");
    setBusy(true);
    try { await saveMyPix(proId, r.chave, n); setSalva(r.chave); setValor(pixMostrar(r.chave)); onSalvo(r.chave); toast("Chave Pix salva", true); }
    catch (x) { toast((x as Error).message); } finally { setBusy(false); }
  };
  const [ph, dica, modo] = DICA[tipo];

  return (
    <div className="card stack" style={{ gap: 10 }}>
      <b>Chave Pix para receber</b>
      <span className="meta" style={{ fontSize: 13 }}>
        As clientes pagam por Pix direto para você. A chave aparece só para quem tem uma reserva com você esperando pagamento, nunca no seu perfil.
      </span>
      {salva
        ? <p className="meta" style={{ margin: 0 }}>Chave atual: <b>{pixMostrar(salva)}</b></p>
        : <p className="warn" style={{ margin: 0 }}>Sem chave Pix as clientes não conseguem pagar suas reservas.</p>}
      <label>Tipo de chave
        <select value={tipo} onChange={(x) => trocarTipo(x.target.value as PixTipo)}>
          {PIX_TIPOS.map(([id, t]) => <option key={id} value={id}>{id === "aleatoria" ? t + " (recomendada)" : t}</option>)}
        </select>
      </label>
      <label>Chave Pix
        <input value={valor} placeholder={ph} inputMode={modo} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={77} onChange={(x) => digitar(x.target.value)} />
        <span className="meta" style={{ fontSize: 12, fontWeight: 400 }}>{dica}</span>
      </label>
      <label>Nome do titular da conta
        <input value={titular} maxLength={60} autoComplete="off" onChange={(x) => setTitular(x.target.value)} />
        <span className="meta" style={{ fontSize: 12, fontWeight: 400 }}>Como está no banco. A cliente confere esse nome antes de pagar.</span>
      </label>
      <button className="btn full" disabled={busy} onClick={salvar}>{busy ? "Salvando…" : salva ? "Trocar chave Pix" : "Salvar chave Pix"}</button>
    </div>
  );
}
