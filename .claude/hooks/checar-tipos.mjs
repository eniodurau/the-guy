// Hook PostToolUse: depois de editar um arquivo .ts/.tsx, roda o TypeScript (npm run typecheck).
// Se houver erro, sai com código 2 para o Claude ver a mensagem e corrigir.
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const entrada = JSON.parse(readFileSync(0, "utf8") || "{}");
const caminho = String(entrada.tool_input?.file_path ?? "");
if (!/\.(ts|tsx)$/.test(caminho)) process.exit(0);

const raiz = process.env.CLAUDE_PROJECT_DIR || process.cwd();
if (!existsSync(raiz + "/node_modules/typescript")) process.exit(0); // sem npm install ainda: não checa

try {
  execSync("npx tsc --noEmit", { cwd: raiz, stdio: "pipe", timeout: 90_000 });
} catch (e) {
  const saida = (e.stdout?.toString() ?? "") + (e.stderr?.toString() ?? "");
  console.error("O TypeScript achou erros depois dessa edição:\n" + saida.split("\n").slice(0, 30).join("\n"));
  process.exit(2);
}
