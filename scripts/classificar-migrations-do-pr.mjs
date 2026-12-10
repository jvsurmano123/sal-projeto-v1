import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { anotarNoResumo } from './anotar-no-resumo.mjs';
import { migrationsForaDosPermitidos } from './classificar-comandos.mjs';
import { migrationsDoNucleo, PASTA_DAS_MIGRATIONS } from './aplicar-migrations-nucleo.mjs';
import { RAMO_DE_REFERENCIA, arquivosDaReferencia } from './conferir-ordem-das-migrations.mjs';

export { RAMO_DE_REFERENCIA };

export function novasDoNucleo(daMain, doPullRequest) {
  return migrationsDoNucleo(doPullRequest).filter((migracao) => !daMain.includes(migracao.arquivo));
}

export function classificarNovasDoPr({ raiz, daMain, doPullRequest }) {
  const novas = novasDoNucleo(daMain, doPullRequest);
  return { novas, fora: migrationsForaDosPermitidos(novas, raiz, PASTA_DAS_MIGRATIONS) };
}

export function linhasDoResumo({ novas, fora }) {
  if (novas.length === 0) return ['migrations novas do PR: nenhuma'];
  const cabecalho = `migrations novas do PR: ${novas.map((migracao) => migracao.arquivo).join(', ')}`;
  if (fora.length === 0) return [cabecalho, 'todas dentro da lista de permitidos (D-1024)'];
  return [
    cabecalho,
    `${fora.length} fora da lista de permitidos, para o revisor ver antes:`,
    ...fora.flatMap(({ arquivo, proibidos }) =>
      proibidos.map((problema) => `${arquivo} — ${problema.rotulo}: ${problema.motivo}`),
    ),
  ];
}

function principal() {
  const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const referencia = process.env.MIGRATIONS_BASE_REF ?? RAMO_DE_REFERENCIA;
  let daMain;
  try {
    daMain = arquivosDaReferencia(raiz, referencia);
  } catch {
    console.error(`ERRO: não foi possível ler ${referencia}. Busque a referência antes de rodar o check.`);
    process.exit(1);
  }
  const resultado = classificarNovasDoPr({
    raiz,
    daMain,
    doPullRequest: readdirSync(resolve(raiz, PASTA_DAS_MIGRATIONS)),
  });
  const linhas = linhasDoResumo(resultado);
  for (const linha of linhas) console.log(linha);
  anotarNoResumo(...linhas);
  if (resultado.fora.length > 0) {
    console.log('::warning::migration fora da lista de permitidos: veja o resumo do job (o CI não falha por isso).');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
