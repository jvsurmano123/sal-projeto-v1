import { appendFileSync } from 'node:fs';

export function anotarNoResumo(...linhas) {
  const arquivo = process.env.GITHUB_STEP_SUMMARY;
  if (!arquivo) return;
  appendFileSync(arquivo, `${linhas.map((linha) => `- ${linha}`).join('\n')}\n`);
}
