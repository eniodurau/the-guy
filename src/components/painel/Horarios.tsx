"use client";
// Aba "Horários" do painel: dias e horário de atendimento; tocando no dia abre a grade (30 em 30 min)
// para marcar os horários em que não atende. Sem horário, a profissional não aparece para as clientes.
import { useEffect, useState } from "react";
import { getMyPro, saveHours } from "@/lib/api";
import { hhmm } from "@/lib/rules";
import { useApp } from "@/lib/state";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const ORDEM = [1, 2, 3, 4, 5, 6, 0];
const PADRAO: [number, number] = [9 * 60, 18 * 60];
const OPCOES = Array.from({ length: 33 }, (_, i) => 6 * 60 + i * 30); // 06:00 até 22:00
type H = ([number, number] | null)[];

export default function Horarios({ proId }: { proId: string }) {
  const { toast } = useApp();
  const [h, setH] = useState<H | null>(null);
  const [bl, setBl] = useState<number[][]>([[], [], [], [], [], [], []]);
  const [aberto, setAberto] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { getMyPro(proId).then((p) => { setH(p.hours); if (p.blocked) setBl(p.blocked); }).catch((x) => toast(x.message)); }, [proId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!h) return <p className="loading">Carregando…</p>;
  const set = (d: number, v: [number, number] | null) => setH(h.map((x, i) => (i === d ? v : x)));
  const toggle = (d: number, m: number) => setBl(bl.map((x, i) => (i !== d ? x : x.includes(m) ? x.filter((y) => y !== m) : [...x, m])));
  const sel = (label: string, val: number, on: (m: number) => void) => (
    <select aria-label={label} value={val} onChange={(e) => on(Number(e.target.value))}>{OPCOES.map((m) => <option key={m} value={m}>{hhmm(m)}</option>)}</select>
  );
  const salvar = async () => {
    setBusy(true);
    try { await saveHours(proId, h, bl); toast("Horários salvos"); } catch (x) { toast((x as Error).message); } finally { setBusy(false); }
  };
  const nenhum = h.every((x) => !x);

  return (
    <div className="sect">
      {nenhum && <p className="warn">Você ainda não tem horário de atendimento, por isso não aparece nas buscas. Marque os dias que atende e salve.</p>}
      <div className="hrs">
        {ORDEM.map((d) => {
          const v = h[d];
          const blocos = v ? Array.from({ length: (v[1] - v[0]) / 30 }, (_, i) => v[0] + i * 30) : [];
          const nBl = blocos.filter((m) => bl[d].includes(m)).length;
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
              {v && (
                <button className="hrs-add" aria-expanded={aberto === d} onClick={() => setAberto(aberto === d ? null : d)}>
                  {aberto === d ? "Fechar horários" : nBl ? `${nBl} horário${nBl > 1 ? "s" : ""} sem atender · editar` : "Marcar horários em que não atendo"}
                </button>
              )}
              {v && aberto === d && (
                <div className="hrs-grade">
                  <p className="mut">Toque nos horários em que você <b>não</b> vai atender. Cada um vale 30 minutos.</p>
                  <div className="hrs-slots">
                    {blocos.map((m) => {
                      const off = bl[d].includes(m);
                      return <button key={m} className="hrs-slot" aria-pressed={off} onClick={() => toggle(d, m)}>{hhmm(m)}<small>{off ? "não atendo" : "livre"}</small></button>;
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <button className="btn" disabled={busy} onClick={salvar}>{busy ? "Salvando…" : "Salvar horários"}</button>
    </div>
  );
}
