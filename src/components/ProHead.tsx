import Link from "next/link";
import type { Pro } from "@/lib/types";
import { ini, nota, bgUrl } from "@/lib/rules";

export default function ProHead({ p, big, link = true }: { p: Pro; big?: boolean; link?: boolean }) {
  const inner = (
    <>
      <div className="av" aria-hidden="true" style={{ ...(big ? { width: 64, height: 64, fontSize: 22 } : {}), ...(p.photo ? { backgroundImage: bgUrl(p.photo), backgroundSize: "cover", backgroundPosition: "center" } : {}) }}>{p.photo ? "" : ini(p.name)}</div>
      <div>
        {big ? <h2 style={{ fontSize: 22 }}>{p.name}</h2> : <h3>{p.name}</h3>}
        <div className="meta">
          {p.neighborhood} · <span className="star">★ {nota(p.rating)}</span> {p.ratingCount ? `(${p.ratingCount}${big ? " avaliações" : ""})` : "(nova)"}
          {link && <> · <span className="lnk">Ver perfil</span></>}
        </div>
        {big && p.verified && <div className="meta">Documentos conferidos</div>}
      </div>
    </>
  );
  return link ? <Link className="head who" href={`/profissional/${p.id}`}>{inner}</Link> : <div className="head">{inner}</div>;
}
