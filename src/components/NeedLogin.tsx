import Link from "next/link";
export default function NeedLogin({ what }: { what: string }) {
  return (
    <div className="ok">
      <h2>Entre na sua conta</h2>
      <p className="meta">Entre para ver {what}.</p>
      <Link className="btn" href="/entrar">Entrar</Link>
      <Link className="btn ghost" href="/entrar?criar=1">Criar conta</Link>
    </div>
  );
}
