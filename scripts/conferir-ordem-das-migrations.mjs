import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PASTA_DAS_MIGRATIONS = 'supabase/migrations';
export const RAMO_DE_REFERENCIA = 'origin/main';
const MIGRATION_VERSIONADA = /^(\d{4,14})_.+\.sql$/;

export function versaoDaMigration(arquivo) {
  const partes = MIGRATION_VERSIONADA.exec(arquivo);
  return partes === null ? undefined : partes[1];
}

export function migracoesVersionadas(arquivos) {
  return arquivos
    .flatMap((arquivo) => {
      const versao = versaoDaMigration(arquivo);
      return versao === undefined ? [] : [{ arquivo, versao }];
    })
    .sort((a, b) => a.versao.localeCompare(b.versao));
}

export function conferirOrdemDasMigrations(daMain, doPullRequest) {
  const ultima = migracoesVersionadas(daMain).at(-1);
  const novas = migracoesVersionadas(doPullRequest).filter((migration) => !daMain.includes(migration.arquivo));
  if (ultima === undefined) return { ok: true, novas, ultima: undefined };
  const atrasadas = novas.filter((migration) => migration.versao <= ultima.versao);
  if (atrasadas.length === 0) return { ok: true, novas, ultima };
  const nomes = atrasadas.map((migration) => migration.arquivo).join(', ');
  return {
    ok: false,
    erro:
      `${nomes} tem versão menor ou igual à última migration da main (${ultima.arquivo}). ` +
      `Renomeie para uma versão posterior a ${ultima.versao}; migration é só para frente (ENG-070, D-998).`,
    novas,
    ultima,
  };
}

export function arquivosDaReferencia(raiz, referencia) {
  const saida = execFileSync('git', ['-C', raiz, 'ls-tree', '--name-only', '-r', referencia, '--', PASTA_DAS_MIGRATIONS], {
    encoding: 'utf8',
  });
  return saida
    .split('\n')
    .filter((caminho) => caminho !== '')
    .map((caminho) => caminho.slice(PASTA_DAS_MIGRATIONS.length + 1));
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
  const resultado = conferirOrdemDasMigrations(daMain, readdirSync(resolve(raiz, PASTA_DAS_MIGRATIONS)));
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    process.exit(1);
  }
  const nomes = resultado.novas.map((migration) => migration.arquivo);
  console.log(
    `ok: ${nomes.length} migration(s) nova(s) com versão posterior à última da ${referencia}` +
      (nomes.length > 0 ? `: ${nomes.join(', ')}` : ''),
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
