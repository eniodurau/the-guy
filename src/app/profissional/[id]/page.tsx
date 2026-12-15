"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Icon from "@/components/Icon";
import ProHead from "@/components/ProHead";
import Screen from "@/components/Screen";
import { CATS } from "@/lib/catalog";
import { nextOpen, openTxt } from "@/lib/filter";
import { HOUSE, IC } from "@/lib/icons";
import { brl, DIAS, feeTxt, hhmm, priceTxt, bgUrl } from "@/lib/rules";
import { useApp } from "@/lib/state";
import { getMyPro, googleMapsLink, isPublished, reviewsOf } from "@/lib/api";
import type { Pro, Review } from "@/lib/types";

export default function Page() { return <Suspense fallback={null}><Perfil /></Suspense>; }

function Perfil() {
  const { id } = useParams<{ id: string }>();
  const { pros: lista, addr, f, me } = useApp();
  // ?previa=1: a própria profissional vê o perfil como a cliente veria (inclusive antes de aprovado)
  const previa = useSearchParams().get("previa") === "1" && me?.proId === id;
  const [mine, setMine] = useState<Pro | null>(null);
  useEffect(() => { if (previa) getMyPro(id).then((x) => setMine({ ...x, services: x.services.filter((s) => isPublished(x.id, s)) })).catch(() => setMine(null)); }, [previa, id]);
  const [reviews, setReviews] = useState<Review[]>([]);
  useEffect(() => { reviewsOf(id).then(setReviews).catch(() => setReviews([])); }, [id]);
  const [ver, setVer] = useState<{ fotos: string[]; nome: string; i: number } | null>(null);
  const pros = previa ? (mine ? [mine] : null) : lista;
  const p = pros?.find((x) => x.id === id);
  if (!pros) return <Screen kind="back" title="Profissional"><p className="loading">Carregando…</p></Screen>;
  if (!p) return <Screen kind="back" title="Profissional"><p className="empty">Profissional não encontrada.</p></Screen>;
  if (previa && !p.services.length) return (
    <Screen kind="back" title={p.name} back="/painel?aba=servicos" nav={false}>
      <p className="empty">Nenhum serviço com 3 fotos ainda. As clientes só veem seu perfil quando pelo menos um serviço tiver 3 fotos.</p>
    </Screen>
  );
  const cs = CATS.filter((c) => p.services.some((x) => x.category === c.id));
  const pr = p.services.map((x) => x.price);
  const open = p.hours.map((h, d) => (h ? d : -1)).filter((d) => d >= 0);
  const h0 = p.hours.find(Boolean) ?? [540, 1080];
  const folga = DIAS.filter((_, d) => !open.includes(d));
  const n = nextOpen(p, { ...f, dia: "qualquer", per: "qualquer" });
  return (
    <Screen kind="back" title={p.name} nav={false} back={previa ? "/painel?aba=perfil" : undefined}>
      {previa && <div className="demo">Prévia: é assim que as clientes veem seu perfil. Serviços com menos de 3 fotos não aparecem.</div>}
      <div className="pad sect">
        <ProHead p={p} big link={false} />
        {p.instagram && <div className="meta" style={{ marginTop: -6 }}>Instagram: {p.instagram}</div>}
        {p.bio.trim() && <div className="card"><p className="lbl" style={{ margin: 0 }}>Sobre</p><p className="bio">{p.bio}</p></div>}
        <div className="card">
          <div>
            <p className="lbl" style={{ margin: 0 }}>Atendimento</p>
            No estúdio, no {p.neighborhood}
            {p.home ? (
              <><br /><span className="badge"><Icon svg={HOUSE} />Também atende em casa, até {p.home.radius} km</span><div className="meta">{feeTxt(p, addr?.neighborhood)}</div></>
            ) : <div className="meta">Não atende a domicílio</div>}
          </div>
          <div>
            <p className="lbl" style={{ margin: 0 }}>Horário</p>
            Das {hhmm(h0[0])} às {hhmm(h0[1])}{folga.length ? ` · folga ${folga.length > 1 ? "aos" : "no"} ${folga.join(" e ")}` : ""}
            {n && <div className="meta">Agenda aberta a partir de {openTxt(n).toLowerCase()}</div>}
          </div>
        </div>
        <h2>{p.services.length} serviços</h2>
        <p className="meta" style={{ margin: 0 }}>{cs.length} {cs.length === 1 ? "categoria" : "categorias"} · de {brl(Math.min(...pr))} a {brl(Math.max(...pr))}</p>
        {cs.map((c) => (
          <div key={c.id}>
            <div className="cathd"><Icon svg={IC[c.id]} /><h3>{c.nome}</h3></div>
            {p.services.filter((x) => x.category === c.id).map((x) => (
              <div key={x.id} className={x.photos.length ? "pp-svc com-fotos" : "pp-svc"}>
                {x.photos.length > 0 && (
                  <div className="carousel">{x.photos.map((u, i) => (
                    <button key={u} className="foto" style={{ backgroundImage: bgUrl(u) }} aria-label={`Foto ${i + 1} de ${x.name}`} onClick={() => setVer({ fotos: x.photos, nome: x.name, i })} />
                  ))}</div>
                )}
                <div className="ln">
                  <div className="grow">{x.name}<br /><small className="meta">{x.duration} min · {x.atHome ? <span className="badge" style={{ padding: "1px 7px" }}><Icon svg={HOUSE} />em casa</span> : "só no estúdio"}</small>{x.description && <><br /><small className="meta">{x.description}</small></>}</div>
                  <b style={{ whiteSpace: "nowrap" }}>{priceTxt(x)}</b>
                  {previa ? <span className="btn" aria-disabled="true">Agendar</span> : <Link className="btn" href={`/agendar/${p.id}?s=${x.id}`}>Agendar</Link>}
                </div>
              </div>
            ))}
          </div>
        ))}
        <div className="card">
          <p className="lbl" style={{ margin: 0 }}>Avaliações</p>
          <div><span className="star">★ {p.rating.toFixed(1).replace(".", ",")}</span> {p.ratingCount ? `· ${p.ratingCount} ${p.ratingCount === 1 ? "avaliação" : "avaliações"}` : "· nova no The Guy"}</div>
          {p.googleCount ? <div className="meta">Inclui {p.googleCount} {p.googleCount === 1 ? "avaliação" : "avaliações"} do Google{p.googlePlaceId && <> · <a className="lnk" href={googleMapsLink(p.googlePlaceId, p.name)} target="_blank" rel="noreferrer">Ver no Google</a></>}</div>
            : !p.ratingCount ? <div className="meta">Perfis novos começam com 5 estrelas. A nota muda com as avaliações das clientes depois de cada atendimento.</div> : null}
          {reviews.map((r, i) => (
            <div key={i} className="review">
              <div className="meta"><span className="star">{"★".repeat(r.nota)}</span>{"☆".repeat(5 - r.nota)} · {r.cliente} · {new Date(r.quando).toLocaleDateString("pt-BR", { month: "short", year: "numeric" })}</div>
              <p>{r.comentario}</p>
            </div>
          ))}
        </div>
      </div>
      {ver && (
        <div className="viewer" role="dialog" aria-modal="true" aria-label={ver.nome} onClick={(e) => e.target === e.currentTarget && setVer(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ver.fotos[ver.i]} alt={`${ver.nome}, foto ${ver.i + 1}`} />
          <button className="vx" aria-label="Fechar" onClick={() => setVer(null)}>×</button>
          {ver.i > 0 && <button className="vp" aria-label="Anterior" onClick={() => setVer({ ...ver, i: ver.i - 1 })}>‹</button>}
          {ver.i < ver.fotos.length - 1 && <button className="vn" aria-label="Próxima" onClick={() => setVer({ ...ver, i: ver.i + 1 })}>›</button>}
          <span className="vc">{ver.nome} · {ver.i + 1} de {ver.fotos.length}</span>
        </div>
      )}
    </Screen>
  );
}
