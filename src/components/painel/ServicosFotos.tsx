"use client";
// Aba "Serviços e fotos" do painel: cada serviço com 3 a 5 fotos do trabalho (a primeira é a capa).
import { useEffect, useRef, useState } from "react";
import { FOTOS_MAX, FOTOS_MIN, getMyPro, removeService, saveService, uploadPhoto } from "@/lib/api";
import { CATS } from "@/lib/catalog";
import { brl, bgUrl } from "@/lib/rules";
import { useApp } from "@/lib/state";
import type { Pro, Service } from "@/lib/types";

const vazio = (home: boolean): Service => ({ id: "", category: "cabelos", name: "", description: "", photos: [], price: 0, priceFrom: false, duration: 60, atHome: home });
const catNome = (id: string) => CATS.find((c) => c.id === id)?.nome ?? id;

export default function ServicosFotos({ proId }: { proId: string }) {
  const { toast } = useApp();
  const [pro, setPro] = useState<Pro | null>(null);
  const [ed, setEd] = useState<Service | null>(null);
  const load = () => getMyPro(proId).then(setPro).catch((x) => toast(x.message));
  useEffect(() => { load(); }, [proId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pro) return <p className="loading">Carregando…</p>;
  const lista = pro.services.filter((s) => s.active !== false);
  return (
    <div className="sect">
      <p className="warn">Cada serviço precisa de <b>{FOTOS_MIN} a {FOTOS_MAX} fotos</b> do seu trabalho. Só aparece para as clientes quando tiver pelo menos {FOTOS_MIN}.</p>
      <div className="list">
        {!lista.length && <p className="empty">Você ainda não tem serviços.</p>}
        {lista.map((s) => {
          const ok = s.photos.length >= FOTOS_MIN;
          return (
            <article key={s.id} className="card svcard">
              <div className="top2">
                <div><b>{s.name}</b><div className="meta">{catNome(s.category)} · {s.priceFrom ? "a partir de " : ""}{brl(s.price)} · {s.duration} min{s.atHome ? " · em casa" : ""}</div></div>
                <span className={"pill " + (ok ? "ok" : "no")}>{ok ? "No ar" : `Faltam ${FOTOS_MIN - s.photos.length}`}</span>
              </div>
              <div className="thumbs">{Array.from({ length: FOTOS_MAX }, (_, i) => s.photos[i]
                ? <span key={i} style={{ backgroundImage: bgUrl(s.photos[i]) }} />
                : <span key={i} className="empty" />)}</div>
              <div className="row"><button className="btn sm" onClick={() => setEd(structuredClone(s))}>Editar serviço e fotos</button></div>
            </article>
          );
        })}
      </div>
      <button className="btn ghost full" onClick={() => setEd(vazio(!!pro.home))}>+ Novo serviço</button>
      {ed && <Editor proId={proId} s={ed} onClose={(mudou) => { setEd(null); if (mudou) load(); }} />}
    </div>
  );
}

function Editor({ proId, s: inicial, onClose }: { proId: string; s: Service; onClose: (mudou: boolean) => void }) {
  const { toast } = useApp();
  const [s, setS] = useState(inicial);
  const [enviando, setEnviando] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const set = (p: Partial<Service>) => setS((x) => ({ ...x, ...p }));
  const falta = FOTOS_MIN - s.photos.length;

  const add = async (files: File[]) => {
    const livres = FOTOS_MAX - s.photos.length;
    if (files.length > livres) toast(`Cabem só mais ${livres}. Usei as ${livres} primeiras.`);
    for (const f of files.slice(0, livres)) {
      setEnviando((n) => n + 1);
      try { const url = await uploadPhoto(proId, f); setS((x) => ({ ...x, photos: [...x.photos, url].slice(0, FOTOS_MAX) })); }
      catch (x) { toast((x as Error).message); } finally { setEnviando((n) => n - 1); }
    }
  };
  const mover = (i: number, d: number) => { const p = [...s.photos]; [p[i], p[i + d]] = [p[i + d], p[i]]; set({ photos: p }); };
  const salvar = async () => {
    if (!s.name.trim()) return toast("Dê um nome ao serviço");
    if (!(s.price > 0)) return toast("Coloque o preço");
    if (!(s.duration >= 10 && s.duration <= 600)) return toast("Duração entre 10 e 600 minutos");
    setSalvando(true);
    try {
      await saveService(proId, { ...s, name: s.name.trim(), description: s.description.trim() });
      toast(s.photos.length >= FOTOS_MIN ? "Serviço salvo e no ar" : `Salvo. Aparece para as clientes quando tiver ${FOTOS_MIN} fotos`, true);
      onClose(true);
    } catch (x) { toast((x as Error).message); setSalvando(false); }
  };
  const apagar = async () => {
    if (!confirm("Tirar este serviço do seu perfil?")) return;
    try { await removeService(proId, s.id); toast("Serviço removido"); onClose(true); } catch (x) { toast((x as Error).message); }
  };

  return (
    <div className="sheet-bg" onClick={(x) => x.target === x.currentTarget && onClose(false)}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={s.id ? "Editar serviço" : "Novo serviço"}>
        <h2>{s.id ? "Editar serviço" : "Novo serviço"}</h2>
        <p className="meta" style={{ margin: "0 0 14px" }}>As fotos mostram seu trabalho. A primeira é a capa.</p>
        <div className="form">
          <p className="lbl" style={{ margin: 0 }}>Fotos do serviço ({s.photos.length} de {FOTOS_MAX})</p>
          <div className="grid5">
            {Array.from({ length: FOTOS_MAX }, (_, i) => {
              const f = s.photos[i];
              if (f) return (
                <div key={i} className="slot has" style={{ backgroundImage: bgUrl(f) }}>
                  <button className="x" aria-label="Remover foto" onClick={() => set({ photos: s.photos.filter((_, j) => j !== i) })}>×</button>
                  {i === 0 && <span className="cover">Capa</span>}
                  <span className="mv">
                    {i > 0 && <button aria-label="Mover para a esquerda" onClick={() => mover(i, -1)}>‹</button>}
                    {i < s.photos.length - 1 && <button aria-label="Mover para a direita" onClick={() => mover(i, 1)}>›</button>}
                  </span>
                </div>
              );
              if (i === s.photos.length) return (
                <button key={i} className="slot" disabled={enviando > 0} onClick={() => file.current?.click()}>
                  <span>{enviando ? "Enviando…" : <><span className="plus">+</span>Adicionar foto<br /><small>{i < FOTOS_MIN ? `(${i + 1} de ${FOTOS_MIN} obrigatórias)` : "(opcional)"}</small></>}</span>
                </button>
              );
              return <div key={i} className="slot" style={{ opacity: 0.5 }}>{i < FOTOS_MIN ? "Obrigatória" : "Opcional"}</div>;
            })}
          </div>
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(x) => { add([...(x.target.files ?? [])]); x.target.value = ""; }} />
          {falta > 0 ? <p className="warn">Faltam {falta} foto{falta > 1 ? "s" : ""} para este serviço aparecer para as clientes.</p>
            : <p className="meta" style={{ margin: 0 }}>Pronto para aparecer no seu perfil.</p>}
          <label>Categoria<select value={s.category} onChange={(x) => set({ category: x.target.value as Service["category"] })}>{CATS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
          <label>Nome do serviço<input value={s.name} placeholder="Ex.: Corte e escova" maxLength={40} onChange={(x) => set({ name: x.target.value })} /></label>
          <label>Descrição curta (opcional)<input value={s.description} placeholder="O que está incluso" maxLength={90} onChange={(x) => set({ description: x.target.value })} /></label>
          <div className="two">
            <label>Preço (R$)<input inputMode="decimal" value={s.price || ""} placeholder="0" onChange={(x) => set({ price: Number(x.target.value.replace(",", ".")) || 0 })} /></label>
            <label>Duração (min)<input inputMode="numeric" value={s.duration || ""} placeholder="60" onChange={(x) => set({ duration: Number(x.target.value) || 0 })} /></label>
          </div>
          <label className="tog"><input type="checkbox" checked={s.priceFrom} onChange={(x) => set({ priceFrom: x.target.checked })} />Preço &quot;a partir de&quot; (eu confirmo o valor final)</label>
          <label className="tog"><input type="checkbox" checked={s.atHome} onChange={(x) => set({ atHome: x.target.checked })} />Faço este serviço em casa</label>
          {s.id && <button className="dangerlink" onClick={apagar}>Tirar este serviço do perfil</button>}
        </div>
        <div className="bar">
          <button className="btn ghost" onClick={() => onClose(false)}>Cancelar</button>
          <button className="btn" disabled={salvando || enviando > 0} onClick={salvar}>{salvando ? "Salvando…" : "Salvar"}</button>
        </div>
      </div>
    </div>
  );
}
