"use client";
import Link from "next/link";
import Icon from "@/components/Icon";
import NeedLogin from "@/components/NeedLogin";
import Screen from "@/components/Screen";
import { signOut } from "@/lib/api";
import { AJUDA, CHEV, LISTA, PARC, PESSOA, PIN, SAIR } from "@/lib/icons";
import { ini } from "@/lib/rules";
import { useApp } from "@/lib/state";
import { DEMO } from "@/lib/supabase";

const M = ({ href, ico, l, sub }: { href: string; ico: string; l: string; sub?: string }) => (
  <Link className="menu" href={href}><Icon svg={ico} /><span className="grow"><b>{l}</b>{sub && <><br /><small className="meta">{sub}</small></>}</span><Icon svg={CHEV} /></Link>
);

export default function Perfil() {
  const { me, meReady, addresses, toast } = useApp();
  return (
    <Screen kind="tab" title="Perfil" sub="Sua conta no The Guy">
      {meReady && !me ? <NeedLogin what="sua conta" /> : me && (
        <div className="pad sect">
          <div className="head">
            <div className="av" style={{ width: 60, height: 60, fontSize: 20 }} aria-hidden="true">{ini(me.profile.name || me.email)}</div>
            <div><h2 style={{ fontSize: 20 }}>{me.profile.name || "Sem nome"}</h2><div className="meta">{me.email}</div></div>
          </div>
          <div>
            <M href="/perfil/dados" ico={PESSOA} l="Meus dados" sub="Nome, CPF e celular" />
            <M href="/perfil/enderecos" ico={PIN} l="Meus endereços" sub={`${addresses.length} ${addresses.length === 1 ? "endereço salvo" : "endereços salvos"}`} />
            <M href="/servicos" ico={LISTA} l="Serviços realizados" sub="Histórico e avaliações" />
            {me.proId && <M href="/painel" ico={LISTA} l="Painel da profissional" sub="Reservas, perfil e fotos" />}
            {(me.profile.role === "admin" || DEMO) && <M href="/admin/parceiras" ico={PARC} l="Pedidos de parceiras" sub="Aprovar ou recusar profissionais" />}
            {(me.profile.role === "admin" || DEMO) && <M href="/admin/avaliacoes" ico={PARC} l="Avaliações e reclamações" sub="Conferir Google e resolver reclamações" />}
            <M href="/suporte" ico={AJUDA} l="Suporte" sub="Dúvidas e ajuda" />
            {!me.proId && <M href="/parceira" ico={PARC} l="Seja nossa parceira" sub="Para profissionais de beleza" />}
          </div>
          <button className="menu sair" onClick={async () => { await signOut(); toast("Você saiu da conta"); }}><Icon svg={SAIR} /><span className="grow"><b>Sair</b></span></button>
        </div>
      )}
    </Screen>
  );
}
