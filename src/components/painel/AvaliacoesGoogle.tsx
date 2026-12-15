"use client";
// Cartão "Avaliações do Google" do painel (aba Meu perfil): a profissional liga a ficha dela no Google Maps.
// A equipe do The Guy confere se a ficha é mesmo dela; depois disso a nota do Google entra na nota do perfil.
import { useEffect, useState } from "react";
import { atualizarGoogle, buscarNoGoogle, desligarGoogle, googleMapsLink, ligarGoogle, meuGoogle } from "@/lib/api";
import { nota } from "@/lib/rules";
import { useApp } from "@/lib/state";
import type { GoogleFicha, MeuGoogle } from "@/lib/types";

const STATUS_G = { pendente: "Em conferência pela equipe do The Guy", conferido: "Conferido: já conta na sua nota", recusado: "Não conferido. Fale com a equipe do The Guy." };

export default function AvaliacoesGoogle({ nome }: { nome: string }) {
  const { toast } = useApp();
  const [g, setG] = useState<MeuGoogle | undefined>(undefined);
  const [q, setQ] = useState(nome);
  const [fichas, setFichas] = useState<GoogleFicha[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [trocar, setTrocar] = useState(false);

  // abre o painel: busca a nota de novo no Google (o servidor vai ao Google no máximo 1 vez por dia)
  useEffect(() => { meuGoogle().then((x) => { setG(x); if (x) atualizarGoogle().then(() => meuGoogle().then(setG)); }).catch(() => setG(null)); }, []);

  const buscar = async () => {
    setBusy(true);
    try { const r = await buscarNoGoogle(q); setFichas(r); if (!r.length) toast("Nada encontrado. Tente o nome com o bairro."); }
    catch (x) { toast((x as Error).message); } finally { setBusy(false); }
  };
  const ligar = async (f: GoogleFicha) => {
    setBusy(true);
    try { await ligarGoogle(f); setG(await meuGoogle()); setFichas(null); setTrocar(false); toast("Ficha ligada. A equipe vai conferir.", true); }
    catch (x) { toast((x as Error).message); } finally { setBusy(false); }
  };
  const desligar = async () => {
    if (!confirm("Desligar o Google do seu perfil? Sua nota passa a contar só as avaliações do app.")) return;
    try { await desligarGoogle(); setG(null); toast("Google desligado"); } catch (x) { toast((x as Error).message); }
  };

  if (g === undefined) return null;
  return (
    <div className="card stack" style={{ gap: 10 }}>
      <b>Avaliações do Google</b>
      <span className="meta" style={{ fontSize: 13 }}>
        Já tem avaliações no Google Maps? Ligue sua ficha e elas entram na sua nota aqui. Sem Google, seu perfil começa com 5 estrelas e a nota muda com as avaliações das clientes do app.
      </span>
      {g && !trocar ? (
        <>
          <div className="google-ficha" style={{ cursor: "default" }}>
            <b>{g.nome}</b>
            <small className="meta">{g.endereco}</small>
            <small>{g.nota != null ? <><span className="star">★ {nota(g.nota)}</span> · {g.total} {g.total === 1 ? "avaliação" : "avaliações"}</> : "Ainda sem avaliações no Google"}</small>
          </div>
          <p className={g.status === "conferido" ? "meta" : "warn"} style={{ margin: 0 }}>{STATUS_G[g.status]}</p>
          <div className="row">
            <a className="chip" href={googleMapsLink(g.placeId, g.nome)} target="_blank" rel="noreferrer">Ver no Google</a>
            <button className="chip" onClick={() => setTrocar(true)}>Trocar ficha</button>
            <button className="chip" onClick={desligar}>Desligar</button>
          </div>
        </>
      ) : (
        <>
          <label>Nome do seu estúdio no Google
            <input value={q} maxLength={120} placeholder="Ex.: Studio Bella Batel" onChange={(x) => setQ(x.target.value)} onKeyDown={(x) => x.key === "Enter" && buscar()} />
          </label>
          <button className="btn full" disabled={busy} onClick={buscar}>{busy ? "Buscando…" : "Buscar no Google"}</button>
          {fichas?.map((f) => (
            <button key={f.placeId} className="google-ficha" disabled={busy} onClick={() => ligar(f)}>
              <b>{f.nome}</b>
              <small className="meta">{f.endereco}</small>
              <small>{f.nota != null ? `★ ${nota(f.nota)} · ${f.total} avaliações` : "Sem avaliações"} · <u>É esta</u></small>
            </button>
          ))}
          {trocar && <button className="link" onClick={() => { setTrocar(false); setFichas(null); }}>Voltar</button>}
        </>
      )}
    </div>
  );
}
