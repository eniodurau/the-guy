"use client";
import { useState } from "react";
import Icon from "./Icon";
import { CLOCK, DOWN, HOUSE, PIN } from "@/lib/icons";
import { BAIRROS } from "@/lib/catalog";
import { dayName, next7 } from "@/lib/rules";
import { useApp } from "@/lib/state";

const PERS = [["qualquer", "Qualquer hora"], ["manha", "Manhã"], ["tarde", "Tarde"], ["noite", "Noite"]] as const;

export default function Filters() {
  const { f, setF } = useApp();
  const [open, setOpen] = useState<null | "reg" | "quando">(null);
  const days = next7();
  const qOn = f.dia !== "qualquer" || f.per !== "qualquer";
  const when = !qOn ? "Dia e horário" :
    (f.dia === "qualquer" ? "Qualquer dia" : dayName(days[f.dia]) + (f.dia > 1 ? " " + days[f.dia].getDate() : "")) + " · " +
    (f.per === "qualquer" ? "qualquer hora" : { manha: "manhã", tarde: "tarde", noite: "noite" }[f.per]);
  const tog = (k: "reg" | "quando") => setOpen(open === k ? null : k);
  return (
    <>
      <div className="fbar">
        <button className={"pill" + (f.reg !== "Todas" ? " on" : "")} aria-expanded={open === "reg"} onClick={() => tog("reg")}>
          <Icon svg={PIN} /><span>{f.reg === "Todas" ? "Toda Curitiba" : f.reg}</span><Icon svg={DOWN} />
        </button>
        <button className={"pill" + (qOn ? " on" : "")} aria-expanded={open === "quando"} onClick={() => tog("quando")}>
          <Icon svg={CLOCK} /><span>{when}</span><Icon svg={DOWN} />
        </button>
        <button className={"pill" + (f.dom ? " on" : "")} aria-pressed={f.dom} onClick={() => setF({ dom: !f.dom })}>
          <Icon svg={HOUSE} /><span>Em casa</span>
        </button>
      </div>
      {open === "reg" && (
        <div className="panel">
          <p className="lbl">Região</p>
          <div className="row">
            {["Todas", ...BAIRROS.map((b) => b.name)].map((b) => (
              <button key={b} className="chip" aria-pressed={f.reg === b} onClick={() => { setF({ reg: b }); setOpen(null); }}>{b === "Todas" ? "Toda Curitiba" : b}</button>
            ))}
          </div>
        </div>
      )}
      {open === "quando" && (
        <div className="panel">
          <p className="lbl">Dia</p>
          <div className="days">
            <button className="day" aria-pressed={f.dia === "qualquer"} onClick={() => setF({ dia: "qualquer" })}><small>Próximos</small><b>7</b><small>dias</small></button>
            {days.map((d, i) => (
              <button key={i} className="day" aria-pressed={f.dia === i} onClick={() => setF({ dia: i })}>
                <small>{dayName(d)}</small><b>{d.getDate()}</b><small>{d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</small>
              </button>
            ))}
          </div>
          <p className="lbl" style={{ marginTop: 16 }}>Período</p>
          <div className="row">
            {PERS.map(([k, l]) => <button key={k} className="chip" aria-pressed={f.per === k} onClick={() => setF({ per: k })}>{l}</button>)}
          </div>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
            <button className="link" onClick={() => setF({ dia: "qualquer", per: "qualquer" })}>Limpar</button>
            <button className="btn" onClick={() => setOpen(null)}>Ver resultados</button>
          </div>
        </div>
      )}
    </>
  );
}
