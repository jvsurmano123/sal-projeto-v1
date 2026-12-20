import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const caminhoDoEslint = join(dirname(require.resolve('eslint/package.json')), 'bin/eslint.js');
const argumentos = process.argv.slice(2);

const resultado = spawnSync(process.execPath, ['--max-old-space-size=6144', caminhoDoEslint, '.', ...argumentos], {
  stdio: 'inherit',
});
if (resultado.error) console.error(`ERRO: não foi possível executar o ESLint: ${resultado.error.message}`);
if (resultado.signal) console.error(`ERRO: o ESLint foi encerrado pelo sinal ${resultado.signal}.`);
process.exit(resultado.status ?? 1);
