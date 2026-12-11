// Hook PreToolUse: impede o Claude de editar à mão arquivos gerados por script, segredos e o lock do npm.
// Recebe o JSON da ferramenta pela entrada padrão. Sair com código 2 bloqueia a edição e mostra o motivo ao Claude.
import { readFileSync } from "node:fs";

const entrada = JSON.parse(readFileSync(0, "utf8") || "{}");
const caminho = String(entrada.tool_input?.file_path ?? "").replace(/\\/g, "/");

const gerados = [
  "src/app/layout.css",
  "src/lib/icons.ts",
  "src/lib/ilustracoes.ts",
  "src/lib/layout-data.ts",
  "src/components/Logo.tsx",
  "supabase/seed.sql",
];

if (gerados.some((g) => caminho.endsWith("/" + g) || caminho === g)) {
  console.error(
    `${caminho} é gerado por script. Não edite à mão: mude o layout HTML e rode /sincronizar-layout ` +
      "(scripts/sincronizar-layout.mjs e scripts/gerar-seed.mjs). Ajustes só do app vão em src/app/app.css."
  );
  process.exit(2);
}
if (/(^|\/)\.env(\.[^/]*)?$/.test(caminho) && !caminho.endsWith(".env.example")) {
  console.error(`${caminho} guarda chaves. Não edite: peça para a pessoa mudar o valor ela mesma.`);
  process.exit(2);
}
if (caminho.endsWith("/package-lock.json") || caminho === "package-lock.json") {
  console.error("package-lock.json é mantido pelo npm. Use npm install em vez de editar.");
  process.exit(2);
}
