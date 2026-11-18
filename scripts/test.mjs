// Executa o Vitest com a letra do drive em maiúscula.
// No Windows, terminais abertos em "c:\" (minúsculo, padrão do VSCode) fazem o Vitest
// carregar módulos duplicados e falhar com "Vitest failed to find the runner".
import { spawnSync } from "node:child_process";

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());

const result = spawnSync(
  process.execPath,
  [`${cwd}/node_modules/vitest/vitest.mjs`, ...process.argv.slice(2)],
  { cwd, stdio: "inherit" },
);

process.exit(result.status ?? 1);
