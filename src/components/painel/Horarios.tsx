"use client";
// Aba "Horários" do painel: dias e horário de atendimento; tocando no dia abre a grade (30 em 30 min)
// para marcar os horários em que não atende. Sem horário, a profissional não aparece para as clientes.
// A grade de hoje fica sempre aberta, e cada dia mostra os horários já agendados na próxima data desse dia.
import { useEffect, useState } from "react";
import { ACTIVE, getBusy, getMyPro, proBookings, saveHours } from "@/lib/api";
import { DEMO } from "@/lib/supabase";
import { hhmm } from "@/lib/rules";
import { useApp } from "@/lib/state";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const PADRAO: [number, number] = [9 * 60, 18 * 60];
const OPCOES = Array.from({ length: 33 }, (_, i) => 6 * 60 + i * 30); // 06:00 até 22:00
type H = ([number, number] | null)[];
type Ag = { start: number; end: number; nome: string };

/** Meia-noite da próxima data (hoje incluso) que cai no dia da semana d. */
function proximaData(d: number, hoje: Date): Date {
  const x = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  x.setDate(x.getDate() + ((d - x.getDay() + 7) % 7));
  return x;
}
const ddmm = (x: Date) => `${String(x.getDate()).padStart(2, "0")}/${String(x.getMonth() + 1).padStart(2, "0")}`;

export default function Horarios({ proId }: { proId: string }) {
  const { toast } = useApp();
  const [h, setH] = useState<H | null>(null);
  const [bl, setBl] = useState<number[][]>([[], [], [], [], [], [], []]);
  const [aberto, setAberto] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [ag, setAg] = useState<Ag[]>([]);
  const [hoje] = useState(() => new Date());
  useEffect(() => { getMyPro(proId).then((p) => { setH(p.hours); if (p.blocked) setBl(p.blocked); }).catch((x) => toast(x.message)); }, [proId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // reservas ativas dos próximos 7 dias; a duração vem do banco (fora do modo demonstração)
    const de = proximaData(hoje.getDay(), hoje), ate = new Date(de.getTime() + 7 * 864e5);
    Promise.all([proBookings(proId), DEMO ? Promise.resolve([]) : getBusy(proId, de, ate)]).then(([bs, oc]) => {
      setAg(bs.filter((b) => ACTIVE.includes(b.status)).map((b) => {
        const start = new Date(b.startsAt).getTime();
        return { start, end: oc.find((o) => o.start === start)?.end ?? start + 60 * 60000, nome: b.clientName.split(" ")[0] };
      }).filter((b) => b.end > de.getTime() && b.start < ate.getTime()));
    }).catch(() => setAg([]));
  }, [proId, hoje]);

  if (!h) return <p className="loading">Carregando…</p>;
  const set = (d: number, v: [number, number] | null) => setH(h.map((x, i) => (i === d ? v : x)));
  const toggle = (d: number, m: number) => setBl(bl.map((x, i) => (i !== d ? x : x.includes(m) ? x.filter((y) => y !== m) : [...x, m])));
  const sel = (label: string, val: number, on: (m: number) => void) => (
    <select aria-label={label} value={val} onChange={(e) => on(Number(e.target.value))}>{OPCOES.map((m) => <option key={m} value={m}>{hhmm(m)}</option>)}</select>
  );
  const salvar = async () => {
    setBusy(true);
    try { await saveHours(proId, h, bl); toast("Horários salvos", true); } catch (x) { toast((x as Error).message); } finally { setBusy(false); }
  };
  const nenhum = h.every((x) => !x);

  return (
    <div className="sect">
      {nenhum && <p className="warn">Você ainda não tem horário de atendimento, por isso não aparece nas buscas. Marque os dias que atende e salve.</p>}
      <div className="hrs">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (hoje.getDay() + i) % 7).map((d) => {
          const v = h[d];
          const blocos = v ? Array.from({ length: (v[1] - v[0]) / 30 }, (_, i) => v[0] + i * 30) : [];
          const nBl = blocos.filter((m) => bl[d].includes(m)).length;
          const eHoje = d === hoje.getDay();
          const data = proximaData(d, hoje).getTime();
          const agendado = (m: number) => ag.find((b) => b.start < data + (m + 30) * 60000 && b.end > data + m * 60000);
          const nAg = blocos.filter((m) => agendado(m)).length;
          const mostra = eHoje || aberto === d;
          return (
            <div key={d} className="hrs-row">
              <div className="hrs-l">
                <label className="hrs-dia"><input type="checkbox" checked={!!v} onChange={(e) => set(d, e.target.checked ? v ?? PADRAO : null)} /> {DIAS[d]}{v && <small className="hrs-data">{eHoje ? "hoje" : ddmm(new Date(data))}</small>}</label>
                {v ? (
                  <span className="hrs-h">
                    {sel(`${DIAS[d]}: começo`, v[0], (m) => set(d, [m, v[1]]))}<span>às</span>{sel(`${DIAS[d]}: fim`, v[1], (m) => set(d, [v[0], m]))}
                  </span>
                ) : <span className="mut">Fechado</span>}
              </div>
              {v && !eHoje && (
                <button className="hrs-add" aria-expanded={aberto === d} onClick={() => setAberto(aberto === d ? null : d)}>
                  {aberto === d ? "Fechar horários" : [nAg ? `${nAg} agendado${nAg > 1 ? "s" : ""}` : "", nBl ? `${nBl} sem atender` : ""].filter(Boolean).join(" · ") + (nAg || nBl ? " · ver horários" : "Marcar horários em que não atendo")}
                </button>
              )}
              {v && mostra && (
                <div className="hrs-grade">
                  <p className="mut">Toque nos horários em que você <b>não</b> vai atender. Cada um vale 30 minutos. Os horários <b>agendados</b> são de reservas de {eHoje ? "hoje" : ddmm(new Date(data))}.</p>
                  <div className="hrs-slots">
                    {blocos.map((m) => {
                      const off = bl[d].includes(m);
                      const a = agendado(m);
                      if (a) return <div key={m} className="hrs-slot ag" title={`Agendado: ${a.nome}`}>{hhmm(m)}<small>agendado</small></div>;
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
