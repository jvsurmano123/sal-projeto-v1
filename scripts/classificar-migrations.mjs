import { appendFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { anotarNoResumo } from './anotar-no-resumo.mjs';
import { migrationsForaDosPermitidos } from './classificar-comandos.mjs';
import { PASTA_DAS_MIGRATIONS, rodarMigrationsDoNucleo } from './aplicar-migrations-nucleo.mjs';
import { URL_LOCAL_PADRAO } from './semear-banco.mjs';

export function classificarPendentes({ url, ambiente = {}, raiz, executar }) {
  const plano = rodarMigrationsDoNucleo({ url, ambiente, modo: 'plano', raiz, executar });
  if (!plano.ok) return { ok: false, erro: plano.erro };
  return {
    ok: true,
    ambiente: plano.ambiente,
    pendentes: plano.pendentes,
    fora: migrationsForaDosPermitidos(plano.pendentes, raiz, PASTA_DAS_MIGRATIONS),
  };
}

function anotarSaida(linha) {
  const arquivo = process.env.GITHUB_OUTPUT;
  if (arquivo) appendFileSync(arquivo, `${linha}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const resultado = classificarPendentes({
    url: process.env.BANCO_URL || URL_LOCAL_PADRAO,
    ambiente: process.env,
    raiz: resolve(dirname(fileURLToPath(import.meta.url)), '..'),
  });
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    anotarNoResumo(`classificação (${process.env.MIGRATIONS_AMBIENTE ?? 'local'}): falhou`);
    process.exit(1);
  }
  for (const migracao of resultado.fora) {
    for (const problema of migracao.proibidos) {
      console.log(`desvia: ${migracao.arquivo} — ${problema.rotulo}: ${problema.motivo}`);
    }
  }
  anotarSaida(`destrutivas=${resultado.fora.length > 0}`);
  anotarNoResumo(
    `classificação (${resultado.ambiente}): ${resultado.pendentes.length} pendente(s), ${resultado.fora.length} fora da lista de permitidos`,
  );
  console.log(
    `ok: ${resultado.pendentes.length} migration(s) pendente(s); ${resultado.fora.length} fora da lista de permitidos.`,
  );
}
