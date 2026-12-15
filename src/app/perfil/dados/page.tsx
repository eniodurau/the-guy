"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Screen from "@/components/Screen";
import { saveProfile } from "@/lib/api";
import { useApp } from "@/lib/state";

const maskCpf = (v: string) => { const d = v.replace(/\D/g, "").slice(0, 11); return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4"); };

export default function Dados() {
  const { me, toast } = useApp();
  const [v, setV] = useState({ name: "", phone: "", cpf: "" });
  useEffect(() => { if (me) setV({ name: me.profile.name, phone: me.profile.phone, cpf: me.profile.cpf }); }, [me]);
  async function save() {
    const c = v.cpf.replace(/\D/g, "");
    if (c && c.length !== 11) return toast("O CPF precisa ter 11 números");
    try { await saveProfile(v); toast("Dados salvos", true); } catch (e) { toast((e as Error).message); }
  }
  return (
    <Screen kind="back" title="Meus dados" back="/perfil">
      <div className="pad sect">
        <div className="form">
          <label>Nome completo<input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} autoComplete="name" /></label>
          <label>E-mail<input value={me?.email ?? ""} disabled /></label>
          <label>Celular (WhatsApp)<input value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} inputMode="tel" autoComplete="tel" placeholder="(41) 9…" /></label>
          <label>CPF (opcional)<input value={v.cpf} onChange={(e) => setV({ ...v, cpf: maskCpf(e.target.value) })} inputMode="numeric" autoComplete="off" /></label>
          <button className="btn" onClick={save}>Salvar</button>
          <p className="meta" style={{ margin: 0 }}>Seu celular vai para a profissional só quando você reserva com ela, para combinar o atendimento.</p>
        </div>
        <Link className="dangerlink" href="/perfil/excluir" style={{ alignSelf: "flex-start" }}>Excluir minha conta</Link>
      </div>
    </Screen>
  );
}
