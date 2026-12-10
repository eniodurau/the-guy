// Copia o visual e os dados de exemplo do layout (HTML de um arquivo só) para o app.
// Uso: node scripts/sincronizar-layout.mjs caminho/para/the-guy-beleza-atualizado.html
// Gera: src/app/layout.css, src/lib/icons.ts, src/components/Logo.tsx, src/lib/layout-data.ts
import fs from "node:fs";

const html = fs.readFileSync(process.argv[2], "utf8");
const out = (p, s) => { fs.writeFileSync(new URL("../" + p, import.meta.url), s); console.log("ok", p); };

// 1) CSS: os blocos <style>, sem comentários, com as fontes vindas do next/font
let css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
css = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n{2,}/g, "\n").trim();
css = css.replace(/(font(?:-family)?:[^;}]*?)\b(Fraunces|"Archivo Black")([,;}])/g, "$1var(--titulo),$2$3").replace(/\bPoppins,/g, "var(--texto),Poppins,");
css = css.replace(/\.(addr|menu|svcrow|menu\.sair)>svg/g, ".$1 svg"); // ícones vêm dentro de <span class="ic">
out("src/app/layout.css", "/* Gerado por scripts/sincronizar-layout.mjs a partir do layout. Não edite à mão: ajustes do app ficam em app.css. */\n" + css + "\n");

// 2) Ícones e dados: avalia só as constantes que interessam do <script>
const js = html.split("<script>")[1].split("</script>")[0];
const pick = (name) => {
  const start = js.search(new RegExp("^const " + name + "=", "m"));
  if (start < 0) throw new Error("não achei " + name);
  let i = js.indexOf("=", start) + 1, depth = 0, q = null;
  for (; i < js.length; i++) {
    const c = js[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === "`") q = c;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (c === ";" && depth === 0) break;
  }
  return js.slice(start, i + 1);
};
const names = ["sv24", "IC", "HOUSE", "LUPA", "CASA", "OK", "PIN", "LISTA", "PESSOA", "CARD", "AJUDA", "PARC", "SAIR", "CHEV", "DOWN", "CLOCK", "CATS", "COLSUB", "PROS", "LOGO", "WORDMARK"];
const v = new Function(names.map(pick).join("\n") + "\nreturn {" + names.join(",") + "}")();

let icons = "// Gerado por scripts/sincronizar-layout.mjs. Ícones do layout (SVG em texto).\n";
icons += "export const IC: Record<string, string> = " + JSON.stringify(v.IC) + ";\n";
for (const k of names.slice(2, 16)) icons += `export const ${k} = ${JSON.stringify(v[k])};\n`;
icons += "/** Escrita \"the guy\" (THE pequeno em cima do g), usada na tela de entrada. */\n";
icons += `export const WORDMARK = ${JSON.stringify(v.WORDMARK)};\n`;
out("src/lib/icons.ts", icons);

const inner = v.LOGO.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "")
  .replace(/fill="var\(--berry-ink\)"/g, "fill={INK}").replace(/fill="var\(--berry\)"/g, "fill={BG}").replace(/\/>/g, " />");
out("src/components/Logo.tsx", `// Gerado por scripts/sincronizar-layout.mjs.
const INK = "var(--berry-ink)", BG = "var(--berry)";
export default function Logo({ className = "logo" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" role="img" aria-label="The Guy">
      ${inner}
    </svg>
  );
}
`);

const pros = v.PROS.map(({ oc, ...p }) => p); // "oc" era só a ocupação simulada do protótipo
out("src/lib/layout-data.ts", `// Gerado por scripts/sincronizar-layout.mjs: categorias e profissionais de exemplo do layout.
import type { CategoryId } from "./types";
export const CATS: { id: CategoryId; nome: string; subs: string[] }[] = ${JSON.stringify(v.CATS, null, 1)};
/** Serviços de coloração: preço "a partir de", ajustado pelo comprimento do cabelo. */
export const COLORACAO: string[] = ${JSON.stringify(v.COLSUB)};
export type RawPro = { id: number; nome: string; bairro: string; nota: number; av: number; d: { base: number; km: number; raio: number } | null; h: [number, number]; folga: number[]; cores?: number[]; s: [CategoryId, string, number, number, number][] };
export const RAW_PROS: RawPro[] = ${JSON.stringify(pros)};
`);

// Ilustrações dos cards da tela inicial e dos serviços (unhas, cabelo, cílios, sobrancelha):
// copia as funções de desenho do layout tal como estão.
const pickAny = (name) => {
  const m = new RegExp("(^|[;\\s])const " + name + "=").exec(js);
  if (!m) throw new Error("não achei " + name);
  const start = m.index + m[1].length;
  let i = js.indexOf("=", start) + 1, depth = 0, q = null;
  for (; i < js.length; i++) {
    const c = js[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === "`") q = c;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (c === ";" && depth === 0) break;
  }
  return js.slice(start, i + 1);
};
const pickFn = (name) => {
  const start = js.indexOf("function " + name + "(");
  if (start < 0) throw new Error("não achei " + name);
  let i = js.indexOf("{", start), depth = 0, q = null;
  for (; i < js.length; i++) {
    const c = js[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === "`") q = c;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) break;
  }
  return js.slice(start, i + 1);
};
const ilu = [
  "let gid=0;",
  ...["HAIR", "ESTILOS", "CORES", "REP", "solid"].map(pickAny),
  ...["lashSvg", "nailSvg", "hairSvg", "browSvg", "svcSvg"].map(pickFn),
].join("\n");
out("src/lib/ilustracoes.ts", `// @ts-nocheck
// Gerado por scripts/sincronizar-layout.mjs: desenhos do layout (cards da tela inicial e serviços).
import { IC } from "./icons";
import { COLORACAO as COLSUB } from "./layout-data";
${ilu}
/** Desenho do card de uma categoria na tela inicial (o mesmo do layout). */
export function catSvg(id: string): string { return REP[id] ? svcSvg(null, [id, REP[id]], 1) : ""; }
export { svcSvg };
`);
