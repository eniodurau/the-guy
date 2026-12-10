"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Icon from "@/components/Icon";
import Screen from "@/components/Screen";
import { WORDMARK } from "@/lib/icons";
import { signInEmail, signInGoogle } from "@/lib/api";
import { useApp } from "@/lib/state";
import { DEMO } from "@/lib/supabase";

export default function Page() { return <Suspense fallback={null}><Entrar /></Suspense>; }

function Entrar() {
  const { me, toast } = useApp();
  const router = useRouter();
  const next = useSearchParams().get("next") || "/";
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  useEffect(() => { if (me) router.replace(next); }, [me, next, router]);
  useEffect(() => { if (next !== "/") sessionStorage.setItem("theguy-next", next); }, [next]);

  async function mail() {
    if (!email.includes("@")) return toast("Confira o e-mail");
    try { await signInEmail(email); if (!DEMO) setSent(true); } catch (e) { toast((e as Error).message); }
  }
  return (
    <Screen kind="hello" title="Olá" nav={false}>
      <div className="ok">
        {sent ? (
          <><h2>Confira seu e-mail</h2><p className="meta">Mandamos um link para {email}. Toque nele neste aparelho para entrar.</p></>
        ) : (
          <>
            <Icon svg={WORDMARK} />
            <h2>Entre para reservar</h2>
            <p className="meta">Seus horários, endereços e avaliações ficam guardados na sua conta.</p>
            <button className="btn full" onClick={() => signInGoogle().catch((e) => toast(e.message))}>Entrar com Google</button>
            <div className="form" style={{ width: "100%" }}>
              <label style={{ textAlign: "left" }}>Ou com seu e-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="voce@email.com" /></label>
              <button className="btn ghost" onClick={mail}>Receber link de acesso</button>
            </div>
          </>
        )}
      </div>
    </Screen>
  );
}
