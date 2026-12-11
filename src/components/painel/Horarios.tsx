"use client";
// Aba "Horários" do painel: dias, horários de atendimento e pausa (ex.: almoço). Sem horário, a profissional não aparece para as clientes.
import { useEffect, useState } from "react";
import { getMyPro, saveHours } from "@/lib/api";
import { hhmm } from "@/lib/rules";
import { useApp } from "@/lib/state";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const ORDEM = [1, 2, 3, 4, 5, 6, 0];
const PADRAO: [number, number] = [9 * 60, 18 * 60];
const PAUSA: [number, number] = [12 * 60, 13 * 60];
const OPCOES = Array.from({ length: 33 }, (_, i) => 6 * 60 + i * 30); // 06:00 até 22:00
type H = ([number, number] | null)[];

export default function Horarios({ proId }: { proId: string }) {
  const { toast } = useApp();
  const [h, setH] = useState<H | null>(null);
  const [pz, setPz] = useState<H>([null, null, null, null, null, null, null]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { getMyPro(proId).then((p) => { setH(p.hours); if (p.breaks) setPz(p.breaks); }).catch((x) => toast(x.message)); }, [proId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!h) return <p className="loading">Carregando…</p>;
  const set = (d: number, v: [number, number] | null) => { setH(h.map((x, i) => (i === d ? v : x))); if (!v) setP(d, null); };
  const setP = (d: number, v: [number, number] | null) => setPz((cur) => cur.map((x, i) => (i === d ? v : x)));
  const sel = (label: string, val: number, on: (m: number) => void) => (
    <select aria-label={label} value={val} onChange={(e) => on(Number(e.target.value))}>{OPCOES.map((m) => <option key={m} value={m}>{hhmm(m)}</option>)}</select>
  );
  const salvar = async () => {
    setBusy(true);
    try { await saveHours(proId, h, pz); toast("Horários salvos"); } catch (x) { toast((x as Error).message); } finally { setBusy(false); }
  };
  const nenhum = h.every((x) => !x);

  return (
    <div className="sect">
      {nenhum && <p className="warn">Você ainda não tem horário de atendimento, por isso não aparece nas buscas. Marque os dias que atende e salve.</p>}
      <div className="hrs">
        {ORDEM.map((d) => {
          const v = h[d]; const b = pz[d];
          return (
            <div key={d} className="hrs-row">
              <div className="hrs-l">
                <label className="hrs-dia"><input type="checkbox" checked={!!v} onChange={(e) => set(d, e.target.checked ? v ?? PADRAO : null)} /> {DIAS[d]}</label>
                {v ? (
                  <span className="hrs-h">
                    {sel(`${DIAS[d]}: começo`, v[0], (m) => set(d, [m, v[1]]))}<span>às</span>{sel(`${DIAS[d]}: fim`, v[1], (m) => set(d, [v[0], m]))}
                  </span>
                ) : <span className="mut">Fechado</span>}
              </div>
              {v && (b ? (
                <div className="hrs-l hrs-pausa">
                  <span className="mut">Pausa</span>
                  <span className="hrs-h">
                    {sel(`${DIAS[d]}: começo da pausa`, b[0], (m) => setP(d, [m, b[1]]))}<span>às</span>{sel(`${DIAS[d]}: fim da pausa`, b[1], (m) => setP(d, [b[0], m]))}
                    <button className="hrs-x" aria-label={`Tirar pausa de ${DIAS[d]}`} onClick={() => setP(d, null)}>×</button>
                  </span>
                </div>
              ) : (
                <button className="hrs-add" onClick={() => setP(d, PAUSA)}>+ Pausa (ex.: almoço)</button>
              ))}
            </div>
          );
        })}
      </div>
      <button className="btn" disabled={busy} onClick={salvar}>{busy ? "Salvando…" : "Salvar horários"}</button>
    </div>
  );
}
