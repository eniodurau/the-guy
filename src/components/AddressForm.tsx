"use client";
import { useState } from "react";
import { addAddress, lookupCep } from "@/lib/api";
import { BAIRROS } from "@/lib/catalog";
import { useApp } from "@/lib/state";

/** Formulário de endereço com busca por CEP (ViaCEP). */
export default function AddressForm({ onSaved }: { onSaved?: () => void }) {
  const { reloadAddresses, setAddrId, toast } = useApp();
  const [v, setV] = useState({ label: "", cep: "", street: "", number: "", complement: "", neighborhood: "Centro" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });

  async function cep(e: React.ChangeEvent<HTMLInputElement>) {
    const d = e.target.value.replace(/\D/g, "").slice(0, 8);
    const masked = d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d;
    setV((x) => ({ ...x, cep: masked }));
    if (d.length === 8) {
      const r = await lookupCep(d);
      if (!r) return toast("CEP não encontrado");
      if (r.city !== "Curitiba") toast("Por enquanto atendemos só em Curitiba");
      const ok = BAIRROS.some((b) => b.name === r.neighborhood);
      if (!ok) toast(`Ainda não atendemos ${r.neighborhood}. Escolha o bairro mais perto.`);
      setV((x) => ({ ...x, street: r.street || x.street, neighborhood: ok ? r.neighborhood : x.neighborhood }));
    }
  }
  async function save() {
    if (!v.street.trim() || !v.number.trim()) return toast("Preencha a rua e o número");
    setBusy(true);
    try {
      const id = await addAddress({ ...v, label: v.label.trim() || "Casa" });
      await reloadAddresses();
      setAddrId(id);
      toast("Endereço salvo", true);
      onSaved?.();
    } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="form">
      <p className="lbl" style={{ margin: 0 }}>Novo endereço</p>
      <label>Apelido<input value={v.label} onChange={set("label")} placeholder="Casa, trabalho…" /></label>
      <label>CEP<input value={v.cep} onChange={cep} inputMode="numeric" placeholder="80000-000" autoComplete="postal-code" /></label>
      <label>Rua<input value={v.street} onChange={set("street")} autoComplete="address-line1" /></label>
      <div className="two">
        <label>Número<input value={v.number} onChange={set("number")} inputMode="numeric" /></label>
        <label>Complemento<input value={v.complement} onChange={set("complement")} placeholder="Apto, bloco" /></label>
      </div>
      <label>Bairro<select value={v.neighborhood} onChange={set("neighborhood")}>{BAIRROS.map((b) => <option key={b.name}>{b.name}</option>)}</select></label>
      <button className="btn" onClick={save} disabled={busy}>{busy ? "Salvando…" : "Salvar endereço"}</button>
    </div>
  );
}
