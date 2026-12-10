"use client";
import Link from "next/link";
import { useState } from "react";
import AddressForm from "./AddressForm";
import Icon from "./Icon";
import { PIN } from "@/lib/icons";
import { useApp } from "@/lib/state";

export default function AddressBox() {
  const { me, meReady, addresses, addr, setAddrId } = useApp();
  const [edit, setEdit] = useState(false);
  if (meReady && !me)
    return (
      <div className="addr"><Icon svg={PIN} /><div className="grow"><small className="meta">Seu endereço</small><b>Entre para salvar seu endereço</b></div><Link className="chip" href="/entrar">Entrar</Link></div>
    );
  const line = addr ? `${addr.street}, ${addr.number}${addr.complement ? ", " + addr.complement : ""} · ${addr.neighborhood}` : "Adicione seu endereço";
  return (
    <>
      <div className="addr">
        <Icon svg={PIN} />
        <div className="grow"><small className="meta">Seu endereço</small><b>{line}</b></div>
        <button className="chip" onClick={() => setEdit(!edit)}>{edit ? "Fechar" : addr ? "Trocar" : "Adicionar"}</button>
      </div>
      {edit && (
        <div className="card">
          {addresses.length > 0 && <p className="lbl" style={{ margin: 0 }}>Endereços salvos</p>}
          {addresses.map((x) => (
            <label key={x.id} className="opt">
              <input type="radio" name="addr" checked={x.id === addr?.id} onChange={() => { setAddrId(x.id); setEdit(false); }} />
              <span className="grow">{x.label}<br /><small className="meta">{x.street}, {x.number} · {x.neighborhood}</small></span>
            </label>
          ))}
          <AddressForm onSaved={() => setEdit(false)} />
          <p className="meta" style={{ margin: 0 }}>Usamos o endereço para mostrar quem está perto e quem atende na sua casa.</p>
        </div>
      )}
    </>
  );
}
