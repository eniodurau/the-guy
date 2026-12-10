"use client";
import AddressForm from "@/components/AddressForm";
import Screen from "@/components/Screen";
import { removeAddress } from "@/lib/api";
import { useApp } from "@/lib/state";

export default function Enderecos() {
  const { addresses, addr, setAddrId, reloadAddresses, toast } = useApp();
  return (
    <Screen kind="back" title="Meus endereços" back="/perfil">
      <div className="pad sect">
        <div className="list">
          {addresses.map((a) => (
            <article key={a.id} className="card">
              <div><b>{a.label}</b>{a.id === addr?.id && <> <span className="badge">Em uso</span></>}<div className="meta">{a.street}, {a.number}{a.complement ? ", " + a.complement : ""} · {a.neighborhood}</div></div>
              <div className="row">
                {a.id !== addr?.id && <button className="chip" onClick={() => { setAddrId(a.id); toast("Endereço em uso"); }}>Usar este</button>}
                <button className="chip" onClick={async () => { await removeAddress(a.id); await reloadAddresses(); }}>Remover</button>
              </div>
            </article>
          ))}
        </div>
        <div className="card"><AddressForm /></div>
      </div>
    </Screen>
  );
}
