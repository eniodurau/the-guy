"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import NeedLogin from "@/components/NeedLogin";
import Screen from "@/components/Screen";
import { getApplications, sendPartnerApplication, type Application } from "@/lib/api";
import { BAIRROS, CATS } from "@/lib/catalog";
import { OK } from "@/lib/icons";
import { useApp } from "@/lib/state";

export default function Parceira() {
  const { toast, me, meReady } = useApp();
  const [v, setV] = useState({ name: "", category: CATS[0].id as string, neighborhood: BAIRROS[0].name, instagram: "", whatsapp: "", home: false });
  const [ok, setOk] = useState(false);
  const [meu, setMeu] = useState<Application | null>(null);
  useEffect(() => {
    if (!me) return;
    setV((x) => ({ ...x, name: x.name || me.profile.name, whatsapp: x.whatsapp || me.profile.phone }));
    getApplications().then((l) => setMeu(l.find((a) => a.mine && a.status !== "aprovada") ?? null)).catch(() => null);
  }, [me]);
  async function send() {
    if (!v.name.trim() || !v.whatsapp.trim()) return toast("Preencha nome e WhatsApp");
    try { await sendPartnerApplication(v); setOk(true); window.scrollTo(0, 0); } catch (e) { toast((e as Error).message); }
  }
  if (meReady && !me) return <Screen kind="back" title="Seja nossa parceira" back="/perfil"><NeedLogin what="seu cadastro de parceira" /></Screen>;
  if (meu?.status === "pendente" && !ok) return (
    <Screen kind="back" title="Seja nossa parceira" back="/perfil">
      <div className="ok"><Icon svg={OK} /><h2>Pedido em análise</h2><p className="meta">Recebemos seu cadastro em {new Date(meu.createdAt).toLocaleDateString("pt-BR")}. A equipe do The Guy confere seus dados e fala com você pelo WhatsApp. Quando aprovar, o Painel da profissional aparece no seu Perfil.</p><Link className="btn" href="/perfil">Voltar ao perfil</Link></div>
    </Screen>
  );
  if (ok) return (
    <Screen kind="back" title="Seja nossa parceira" back="/perfil">
      <div className="ok"><Icon svg={OK} /><h2>Cadastro recebido</h2><p className="meta">A equipe do The Guy confere seus dados e fala com você pelo WhatsApp. Quando aprovar, o Painel da profissional aparece no seu Perfil para você montar seu perfil e colocar as fotos.</p><Link className="btn" href="/perfil">Voltar ao perfil</Link></div>
    </Screen>
  );
  return (
    <Screen kind="back" title="Seja nossa parceira" back="/perfil">
      <div className="pad sect">
        <h2>Atenda mais clientes do seu bairro</h2>
        <ul className="benef">
          <li>Sua agenda aberta: a cliente vê os horários livres e marca sozinha</li>
          <li>O Pix cai direto na sua conta</li>
          <li>Atendimento a domicílio como destaque no seu perfil</li>
          <li>Avaliações que viram reputação</li>
        </ul>
        <div className="card"><b>Quanto custa</b><ul className="benef"><li>15% sobre o valor do serviço, só quando você atende</li><li>O deslocamento é todo seu, sem comissão</li><li>As 20 primeiras parceiras pagam 10% nos primeiros 6 meses</li></ul></div>
        <div className="card form">
          <p className="lbl" style={{ margin: 0 }}>Quero ser parceira</p>
          <label>Nome<input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} autoComplete="name" /></label>
          <label>Serviço principal<select value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}>{CATS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
          <label>Bairro<select value={v.neighborhood} onChange={(e) => setV({ ...v, neighborhood: e.target.value })}>{BAIRROS.map((b) => <option key={b.name}>{b.name}</option>)}</select></label>
          <label>Instagram<input value={v.instagram} onChange={(e) => setV({ ...v, instagram: e.target.value })} placeholder="@seuperfil" /></label>
          <label>WhatsApp<input value={v.whatsapp} onChange={(e) => setV({ ...v, whatsapp: e.target.value })} inputMode="tel" placeholder="(41) 9…" /></label>
          <label className="tog"><input type="checkbox" checked={v.home} onChange={(e) => setV({ ...v, home: e.target.checked })} />Atendo a domicílio</label>
          <button className="btn" onClick={send}>Enviar cadastro</button>
        </div>
      </div>
    </Screen>
  );
}
