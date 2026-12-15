"use client";
// Aba "Meu perfil" do painel: foto, nome, descrição, bairro, Instagram, atendimento em casa e chave Pix.
import { useEffect, useRef, useState } from "react";
import { FOTOS_MIN, getMyPro, getStudioAddress, isPublished, lookupCep, saveMyPro, saveStudioAddress, uploadPhoto, type ProEdit, type StudioAddress } from "@/lib/api";
import { BAIRROS } from "@/lib/catalog";
import AvaliacoesGoogle from "./AvaliacoesGoogle";
import ChavePix from "./ChavePix";
import { ini, bgUrl } from "@/lib/rules";
import { useApp } from "@/lib/state";
import type { Pro } from "@/lib/types";

export const BIO_MAX = 400;

export default function MeuPerfil({ proId, onPreview }: { proId: string; onPreview: () => void }) {
  const { toast } = useApp();
  const [pro, setPro] = useState<Pro | null>(null);
  const [e, setE] = useState<ProEdit | null>(null);
  const [busy, setBusy] = useState(false);
  const [end, setEnd] = useState<StudioAddress>({ cep: "", street: "", number: "", complement: "" });
  const [temEnd, setTemEnd] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => { getStudioAddress(proId).then((a) => { if (a) { setEnd(a); setTemEnd(true); } }).catch(() => null); }, [proId]);
  useEffect(() => {
    getMyPro(proId).then((p) => { setPro(p); setE({ name: p.name, neighborhood: p.neighborhood, bio: p.bio, photo: p.photo, instagram: p.instagram, homeService: !!p.home }); })
      .catch((x) => toast(x.message));
  }, [proId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pro || !e) return <p className="loading">Carregando…</p>;
  const set = (p: Partial<ProEdit>) => setE({ ...e, ...p });
  const itens: [string, boolean][] = [
    ["Foto de perfil", !!e.photo],
    ["Descrição com pelo menos 80 letras", e.bio.trim().length >= 80],
    ["Endereço do estúdio", temEnd],
    ["Chave Pix para receber", !!pro.pixKey],
    [`Pelo menos 1 serviço com ${FOTOS_MIN} fotos`, pro.services.some((s) => isPublished(pro.id, s))],
    ["Horário de atendimento (aba Horários)", pro.hours.some(Boolean)],
    [`Todos os serviços com ${FOTOS_MIN} a 5 fotos`, pro.services.length > 0 && pro.services.every((s) => s.photos.length >= FOTOS_MIN)],
  ];
  const pct = Math.round((itens.filter((i) => i[1]).length / itens.length) * 100);

  const trocarFoto = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try { set({ photo: await uploadPhoto(proId, f, 800) }); toast("Foto pronta. Toque em Salvar perfil.", true); }
    catch (x) { toast((x as Error).message); } finally { setBusy(false); }
  };
  const cep = async (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 8);
    setEnd((x) => ({ ...x, cep: d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d }));
    if (d.length !== 8) return;
    const r = await lookupCep(d);
    if (!r) return toast("CEP não encontrado");
    setEnd((x) => ({ ...x, street: r.street || x.street }));
    if (BAIRROS.some((b) => b.name === r.neighborhood)) set({ neighborhood: r.neighborhood });
  };
  const salvar = async () => {
    if (!e.name.trim()) return toast("Coloque seu nome");
    setBusy(true);
    const preencheu = end.cep || end.street || end.number;
    try {
      await saveMyPro(proId, { ...e, name: e.name.trim(), bio: e.bio.trim(), instagram: e.instagram.trim() });
      if (preencheu) { await saveStudioAddress(proId, end); setTemEnd(true); }
      toast("Perfil salvo", true);
    }
    catch (x) { toast((x as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="sect">
      {pct === 100 ? (
        // perfil completo: sai a lista do que falta, fica só o atalho para a prévia
        <button className="btn ghost full" onClick={onPreview}>Ver como a cliente vê</button>
      ) : (
        <div className="card">
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <b>Seu perfil está {pct}% pronto</b>
            <button className="btn sm ghost" onClick={onPreview}>Ver como a cliente vê</button>
          </div>
          <div className="prog"><i style={{ width: pct + "%" }} /></div>
          <ul className="todo">{itens.map(([t, ok]) => <li key={t} className={ok ? "ok" : ""}>{t}</li>)}</ul>
        </div>
      )}
      <div className="form">
        <p className="lbl" style={{ margin: 0 }}>Foto de perfil</p>
        <div className="avatar-edit">
          <div className="avbig" style={e.photo ? { backgroundImage: bgUrl(e.photo) } : undefined}>{e.photo ? "" : ini(e.name || "?")}</div>
          <div className="stack" style={{ gap: 8 }}>
            <button className="btn sm" disabled={busy} onClick={() => file.current?.click()}>{e.photo ? "Trocar foto" : "Adicionar foto"}</button>
            {e.photo && <button className="dangerlink" style={{ padding: 0, textAlign: "left" }} onClick={() => set({ photo: null })}>Remover</button>}
            <span className="meta" style={{ fontSize: 12 }}>Rosto bem iluminado, de frente. Aparece na busca e no seu perfil.</span>
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={(x) => { trocarFoto(x.target.files?.[0]); x.target.value = ""; }} />
        </div>
        <label>Nome que aparece para as clientes<input value={e.name} maxLength={40} onChange={(x) => set({ name: x.target.value })} /></label>
        <label>Sobre você
          <textarea maxLength={BIO_MAX} value={e.bio} onChange={(x) => set({ bio: x.target.value })}
            placeholder="Conte há quanto tempo atende, sua especialidade, o que leva para o atendimento em casa…" />
          <span className="count">{e.bio.length} / {BIO_MAX}</span>
        </label>
        <div className="two">
          <label>Bairro do estúdio<select value={e.neighborhood} onChange={(x) => set({ neighborhood: x.target.value })}>{BAIRROS.map((b) => <option key={b.name}>{b.name}</option>)}</select></label>
          <label>Instagram (opcional)<input value={e.instagram} placeholder="@seuperfil" maxLength={40} onChange={(x) => set({ instagram: x.target.value })} /></label>
        </div>
        <div className="card stack" style={{ gap: 10 }}>
          <b>Endereço do estúdio</b>
          <span className="meta" style={{ fontSize: 13 }}>A cliente vê só o bairro na busca. O endereço completo aparece para ela depois que a reserva no estúdio é confirmada.</span>
          <label>CEP<input value={end.cep} inputMode="numeric" placeholder="80000-000" autoComplete="postal-code" onChange={(x) => cep(x.target.value)} /></label>
          <label>Rua<input value={end.street} maxLength={120} onChange={(x) => setEnd({ ...end, street: x.target.value })} /></label>
          <div className="two">
            <label>Número<input value={end.number} maxLength={20} onChange={(x) => setEnd({ ...end, number: x.target.value })} /></label>
            <label>Complemento<input value={end.complement} maxLength={60} placeholder="Sala, andar" onChange={(x) => setEnd({ ...end, complement: x.target.value })} /></label>
          </div>
        </div>
        <ChavePix proId={proId} chave={pro.pixKey} nome={pro.pixName} sugestaoNome={pro.name} onSalvo={(k) => setPro({ ...pro, pixKey: k })} />
        <AvaliacoesGoogle nome={pro.name} />
        <label className="tog"><input type="checkbox" checked={e.homeService} onChange={(x) => set({ homeService: x.target.checked })} />Também atendo na casa da cliente</label>
        <button className="btn full" disabled={busy} onClick={salvar}>{busy ? "Salvando…" : "Salvar perfil"}</button>
      </div>
    </div>
  );
}
