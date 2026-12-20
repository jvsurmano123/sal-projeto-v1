import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ARQUIVO_DO_BASELINE = join(raiz, 'scripts/baseline-lint-legado.json');
const caminhoDoEslint = join(dirname(require.resolve('eslint/package.json')), 'bin/eslint.js');

export const LIMITE_DE_ERROS = 231;

export function contarErrosPorArquivoERegra(resultados, base = raiz) {
  const contagem = {};
  for (const resultado of resultados) {
    const arquivo = relative(base, resultado.filePath).split(sep).join('/');
    for (const mensagem of resultado.messages) {
      if (mensagem.severity !== 2) continue;
      const chave = `${arquivo}|${mensagem.ruleId ?? 'fatal'}`;
      contagem[chave] = (contagem[chave] ?? 0) + 1;
    }
  }
  return contagem;
}

export function compararComBaseline(atual, baseline, limite = LIMITE_DE_ERROS) {
  const total = Object.values(atual).reduce((soma, quantidade) => soma + quantidade, 0);
  const regressoes = Object.entries(atual)
    .filter(([chave, quantidade]) => quantidade > (baseline[chave] ?? 0))
    .map(([chave, quantidade]) => ({ chave, esperado: baseline[chave] ?? 0, atual: quantidade }))
    .sort((a, b) => a.chave.localeCompare(b.chave));
  return { ok: total <= limite && regressoes.length === 0, total, regressoes };
}

export function lerResultadoDoEslint(saida) {
  const resultados = JSON.parse(saida);
  if (!Array.isArray(resultados)) throw new Error('a saída do ESLint não é uma lista JSON');
  return resultados;
}

function principal() {
  const eslint = spawnSync(process.execPath, ['--max-old-space-size=6144', caminhoDoEslint, 'src', '-f', 'json'], {
    cwd: raiz,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  if (eslint.error) {
    console.error(`ERRO: não foi possível rodar o ESLint: ${eslint.error.message}`);
    process.exit(1);
  }
  if (eslint.status !== 0 && eslint.status !== 1) {
    console.error(`ERRO: o ESLint terminou com código ${eslint.status}`);
    process.exit(1);
  }
  const atual = contarErrosPorArquivoERegra(lerResultadoDoEslint(eslint.stdout));
  const baseline = JSON.parse(readFileSync(ARQUIVO_DO_BASELINE, 'utf8'));
  const resultado = compararComBaseline(atual, baseline);
  if (resultado.ok) {
    console.log(
      `ok: lint legado com ${resultado.total} erro(s) em src/ dentro do baseline (limite ${LIMITE_DE_ERROS}; 0 regressões)`,
    );
    return;
  }
  for (const regressao of resultado.regressoes) {
    console.error(`REGRESSÃO: ${regressao.chave} (baseline ${regressao.esperado}, atual ${regressao.atual})`);
  }
  if (resultado.total > LIMITE_DE_ERROS) {
    console.error(`ERRO: ${resultado.total} erro(s) em src/, acima do limite ${LIMITE_DE_ERROS}`);
  }
  process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
