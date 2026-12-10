"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import Screen from "@/components/Screen";
import { WORDMARK } from "@/lib/icons";
import { GOOGLE_ON, lookupCep, signInEmail, signInGoogle, verifyEmailCode } from "@/lib/api";
import { cpfValido, guardarCadastro, maskCel, maskCpf } from "@/lib/cadastro";
import { BAIRROS } from "@/lib/catalog";
import { useApp } from "@/lib/state";
import { DEMO } from "@/lib/supabase";

export default function Page() { return <Suspense fallback={null}><Entrar /></Suspense>; }

const GOOGLE_G = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>';

function Entrar() {
  const { me, toast } = useApp();
  const router = useRouter();
  const next = useSearchParams().get("next") || "/";
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [modo, setModo] = useState<"entrar" | "criar">(useSearchParams().get("criar") ? "criar" : "entrar");
  const [c, setC] = useState({ name: "", phone: "", cpf: "", cep: "", street: "", number: "", complement: "", neighborhood: "Centro" });
  const setc = (k: keyof typeof c) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setC({ ...c, [k]: e.target.value });
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (me) router.replace(next); }, [me, next, router]);
  useEffect(() => { if (next !== "/") sessionStorage.setItem("theguy-next", next); }, [next]);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  useEffect(() => { if (step === "code") codeRef.current?.focus(); }, [step]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const m = email.trim().toLowerCase();
    if (modo === "criar") {
      if (c.name.trim().split(/\s+/).length < 2) return toast("Escreva seu nome completo");
      if (!/^\S+@\S+\.\S+$/.test(m)) return toast("Confira o e-mail");
      if (c.phone.replace(/\D/g, "").length < 10) return toast("Confira o celular");
      if (!cpfValido(c.cpf)) return toast("CPF inválido");
      if (!c.street.trim() || !c.number.trim()) return toast("Preencha a rua e o número");
      guardarCadastro({ name: c.name.trim(), phone: c.phone, cpf: c.cpf, address: { label: "Casa", cep: c.cep, street: c.street.trim(), number: c.number.trim(), complement: c.complement.trim(), neighborhood: c.neighborhood } });
    } else if (!/^\S+@\S+\.\S+$/.test(m)) return toast("Confira o e-mail");
    setBusy(true);
    try { await signInEmail(m); setEmail(m); if (!DEMO) { setStep("code"); setCode(""); setWait(60); } }
    catch (err) { toast((err as Error).message); }
    finally { setBusy(false); }
  }
  async function check(e?: React.FormEvent, value = code) {
    e?.preventDefault();
    if (value.length < 6) return toast("Digite o código do e-mail");
    setBusy(true);
    try { await verifyEmailCode(email, value); }
    catch (err) { toast((err as Error).message); setBusy(false); }
  }
  function typeCode(v: string) {
    const d = v.replace(/\D/g, "").slice(0, 8);
    setCode(d);
    if (d.length === 6 && !busy) check(undefined, d);
  }

  async function cep(e: React.ChangeEvent<HTMLInputElement>) {
    const d = e.target.value.replace(/\D/g, "").slice(0, 8);
    setC((x) => ({ ...x, cep: d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d }));
    if (d.length !== 8) return;
    const r = await lookupCep(d);
    if (!r) return toast("CEP não encontrado");
    if (r.city !== "Curitiba") toast("Por enquanto atendemos só em Curitiba");
    const ok = BAIRROS.some((b) => b.name === r.neighborhood);
    if (!ok) toast(`Ainda não atendemos ${r.neighborhood}. Escolha o bairro mais perto.`);
    setC((x) => ({ ...x, street: r.street || x.street, neighborhood: ok ? r.neighborhood : x.neighborhood }));
  }

  return (
    <Screen kind="back" title={modo === "criar" ? "Criar conta" : "Entrar"} back="/" nav={false}>
      <div className="login">
        <Icon svg={WORDMARK} />
        {step === "email" ? (
          <>
            <div className="seg" role="tablist">
              <button role="tab" aria-selected={modo === "entrar"} onClick={() => setModo("entrar")}>Entrar</button>
              <button role="tab" aria-selected={modo === "criar"} onClick={() => setModo("criar")}>Criar conta</button>
            </div>
            {modo === "entrar" ? (
              <>
                <h2>Bom te ver de novo</h2>
                <p className="meta">Sem senha e sem SMS: mandamos um código para o seu e-mail.</p>
                <form className="form" onSubmit={send}>
                  <label>Seu e-mail<input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" autoFocus /></label>
                  <button className="btn full" disabled={busy}>{busy ? "Enviando…" : "Receber código"}</button>
                </form>
                {GOOGLE_ON && (
                  <>
                    <div className="or"><span>ou</span></div>
                    <button className="btn google full" onClick={() => signInGoogle().catch((e) => toast(e.message))}><Icon svg={GOOGLE_G} />Continuar com Google</button>
                  </>
                )}
                <p className="fine">Ainda não tem conta? <button className="inline" onClick={() => setModo("criar")}>Criar conta</button></p>
              </>
            ) : (
              <>
                <h2>Crie sua conta</h2>
                <p className="meta">Leva um minuto. No fim, mandamos um código para confirmar seu e-mail.</p>
                <form className="form" onSubmit={send}>
                  <p className="lbl">Seus dados</p>
                  <label>Nome completo<input value={c.name} onChange={setc("name")} autoComplete="name" placeholder="Ana Souza" /></label>
                  <label>E-mail<input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" /></label>
                  <div className="two">
                    <label>Celular (WhatsApp)<input value={c.phone} onChange={(e) => setC({ ...c, phone: maskCel(e.target.value) })} inputMode="tel" autoComplete="tel-national" placeholder="(41) 99999-0000" /></label>
                    <label>CPF<input value={c.cpf} onChange={(e) => setC({ ...c, cpf: maskCpf(e.target.value) })} inputMode="numeric" placeholder="000.000.000-00" /></label>
                  </div>
                  <p className="lbl">Endereço</p>
                  <label>CEP<input value={c.cep} onChange={cep} inputMode="numeric" autoComplete="postal-code" placeholder="80000-000" /></label>
                  <label>Rua<input value={c.street} onChange={setc("street")} autoComplete="address-line1" /></label>
                  <div className="two">
                    <label>Número<input value={c.number} onChange={setc("number")} inputMode="numeric" /></label>
                    <label>Complemento<input value={c.complement} onChange={setc("complement")} placeholder="Apto, bloco" /></label>
                  </div>
                  <label>Bairro<select value={c.neighborhood} onChange={setc("neighborhood")}>{BAIRROS.map((b) => <option key={b.name}>{b.name}</option>)}</select></label>
                  <button className="btn full" disabled={busy}>{busy ? "Enviando…" : "Criar conta"}</button>
                </form>
                <p className="fine">Já tem conta? <button className="inline" onClick={() => setModo("entrar")}>Entrar</button></p>
              </>
            )}
          </>
        ) : (
          <>
            <h2>Digite o código</h2>
            <p className="meta">Enviamos um e-mail para <b>{email}</b>. Digite aqui o código de 6 dígitos ou toque no link do e-mail neste aparelho. Se não achar, olhe no spam.</p>
            <form className="form" onSubmit={check}>
              <input ref={codeRef} className="otp" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => typeCode(e.target.value)} placeholder="000000" aria-label="Código do e-mail" />
              <button className="btn full" disabled={busy || code.length < 6}>{busy ? "Entrando…" : "Entrar"}</button>
            </form>
            <div className="login-links">
              <button className="link" disabled={wait > 0 || busy} onClick={() => send()}>{wait > 0 ? `Reenviar em ${wait}s` : "Reenviar código"}</button>
              <button className="link" onClick={() => { setStep("email"); setCode(""); }}>Trocar e-mail</button>
            </div>
          </>
        )}
      </div>
    </Screen>
  );
}
