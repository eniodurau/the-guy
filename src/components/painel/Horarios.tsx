"use client";
// Aba "Horários" do painel: dias e horários de atendimento. Sem horário, a profissional não aparece para as clientes.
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
  const [busy, setBusy] = useState(false);
  useEffect(() => { getMyPro(proId).then((p) => setH(p.hours)).catch((x) => toast(x.message)); }, [proId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!h) return <p className="loading">Carregando…</p>;
  const set = (d: number, v: [number, number] | null) => setH(h.map((x, i) => (i === d ? v : x)));
  const salvar = async () => {
    setBusy(true);
    try { await saveHours(proId, h); toast("Horários salvos"); } catch (x) { toast((x as Error).message); } finally { setBusy(false); }
  };
  const nenhum = h.every((x) => !x);

  return (
    <div className="sect">
      {nenhum && <p className="warn">Você ainda não tem horário de atendimento, por isso não aparece nas buscas. Marque os dias que atende e salve.</p>}
      <div className="hrs">
        {ORDEM.map((d) => {
          const v = h[d];
          return (
            <div key={d} className="hrs-row">
              <label className="hrs-dia"><input type="checkbox" checked={!!v} onChange={(e) => set(d, e.target.checked ? v ?? PADRAO : null)} /> {DIAS[d]}</label>
              {v ? (
                <span className="hrs-h">
                  <select aria-label={`${DIAS[d]}: começo`} value={v[0]} onChange={(e) => set(d, [Number(e.target.value), v[1]])}>{OPCOES.map((m) => <option key={m} value={m}>{hhmm(m)}</option>)}</select>
                  <span>às</span>
                  <select aria-label={`${DIAS[d]}: fim`} value={v[1]} onChange={(e) => set(d, [v[0], Number(e.target.value)])}>{OPCOES.map((m) => <option key={m} value={m}>{hhmm(m)}</option>)}</select>
                </span>
              ) : <span className="mut">Fechado</span>}
            </div>
          );
        })}
      </div>
      <button className="btn" disabled={busy} onClick={salvar}>{busy ? "Salvando…" : "Salvar horários"}</button>
    </div>
  );
}
