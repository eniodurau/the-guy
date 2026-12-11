"use client";
// Aba "Meu perfil" do painel: foto, nome, descrição, bairro, Instagram e atendimento em casa.
import { useEffect, useRef, useState } from "react";
import { FOTOS_MIN, getMyPro, isPublished, saveMyPro, uploadPhoto, type ProEdit } from "@/lib/api";
import { BAIRROS } from "@/lib/catalog";
import { ini, bgUrl } from "@/lib/rules";
import { useApp } from "@/lib/state";
import type { Pro } from "@/lib/types";

export const BIO_MAX = 400;

export default function MeuPerfil({ proId, onPreview }: { proId: string; onPreview: () => void }) {
  const { toast } = useApp();
  const [pro, setPro] = useState<Pro | null>(null);
  const [e, setE] = useState<ProEdit | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getMyPro(proId).then((p) => { setPro(p); setE({ name: p.name, neighborhood: p.neighborhood, bio: p.bio, photo: p.photo, instagram: p.instagram, homeService: !!p.home }); })
      .catch((x) => toast(x.message));
  }, [proId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pro || !e) return <p className="loading">Carregando…</p>;
  const set = (p: Partial<ProEdit>) => setE({ ...e, ...p });
  const itens: [string, boolean][] = [
    ["Foto de perfil", !!e.photo],
    ["Descrição com pelo menos 80 letras", e.bio.trim().length >= 80],
    [`Pelo menos 1 serviço com ${FOTOS_MIN} fotos`, pro.services.some((s) => isPublished(pro.id, s))],
    ["Horário de atendimento (aba Horários)", pro.hours.some(Boolean)],
    [`Todos os serviços com ${FOTOS_MIN} a 5 fotos`, pro.services.length > 0 && pro.services.every((s) => s.photos.length >= FOTOS_MIN)],
  ];
  const pct = Math.round((itens.filter((i) => i[1]).length / itens.length) * 100);

  const trocarFoto = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try { set({ photo: await uploadPhoto(proId, f, 800) }); toast("Foto pronta. Toque em Salvar perfil."); }
    catch (x) { toast((x as Error).message); } finally { setBusy(false); }
  };
  const salvar = async () => {
    if (!e.name.trim()) return toast("Coloque seu nome");
    setBusy(true);
    try { await saveMyPro(proId, { ...e, name: e.name.trim(), bio: e.bio.trim(), instagram: e.instagram.trim() }); toast("Perfil salvo"); }
    catch (x) { toast((x as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="sect">
      <div className="card">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <b>Seu perfil está {pct}% pronto</b>
          <button className="btn sm ghost" onClick={onPreview}>Ver como a cliente vê</button>
        </div>
        <div className="prog"><i style={{ width: pct + "%" }} /></div>
        <ul className="todo">{itens.map(([t, ok]) => <li key={t} className={ok ? "ok" : ""}>{t}</li>)}</ul>
      </div>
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
        <label className="tog"><input type="checkbox" checked={e.homeService} onChange={(x) => set({ homeService: x.target.checked })} />Também atendo na casa da cliente</label>
        <button className="btn full" disabled={busy} onClick={salvar}>{busy ? "Salvando…" : "Salvar perfil"}</button>
      </div>
    </div>
  );
}
