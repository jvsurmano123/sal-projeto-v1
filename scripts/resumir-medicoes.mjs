import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ARQUIVO_DO_BANCO = join(RAIZ, 'medicoes', 'fazenda-grande-banco.json');
const ARQUIVO_DO_APARELHO = join(RAIZ, 'medicoes', 'fazenda-grande-aparelho.json');

function ler(caminho) {
  try {
    return JSON.parse(readFileSync(caminho, 'utf8'));
  } catch {
    return null;
  }
}

function megabytes(bytes) {
  return bytes === null || bytes === undefined ? 'não medido' : `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} MB`;
}

function segundos(milissegundos) {
  return milissegundos === null || milissegundos === undefined
    ? 'não medido'
    : `${(milissegundos / 1000).toFixed(1).replace('.', ',')} s`;
}

function milissegundos(valor) {
  return valor === null || valor === undefined ? 'não medido' : `${valor.toFixed(0).replace('.', ',')} ms`;
}

function inteiro(valor) {
  return valor === null || valor === undefined ? 'não medido' : String(valor);
}

const banco = ler(ARQUIVO_DO_BANCO);
const aparelho = ler(ARQUIVO_DO_APARELHO);

const linhas = [
  '## Fazenda grande sintética (D-232, D-990)',
  '',
  '| Medição | Valor | Meta inicial proposta |',
  '| --- | --- | --- |',
  `| Pacote comprimido | ${megabytes(banco?.pacoteComprimidoBytes)} | até 5 MB |`,
  `| Pacote sem compressão | ${megabytes(banco?.pacoteBytes)} | sem meta |`,
  `| Eventos no pacote (62 dias) | ${inteiro(banco?.eventosNoPacote)} | sem meta |`,
  `| Eventos na fazenda | ${inteiro(banco?.eventosNoTotal)} | sem meta |`,
  `| RPC \`pacote_do_campo\` | ${milissegundos(banco?.rpcMilissegundos)} | sem meta |`,
  `| Primeira abertura (3G, CPU 4×) | ${segundos(aparelho?.aberturaMs)} | até 60 s |`,
  `| Envio de 500 lançamentos | ${segundos(aparelho?.envio500Ms)} | até 2 min |`,
  `| Lançamentos gravados | ${inteiro(aparelho?.eventosGravados)} | 500 |`,
  '',
  'Os números são medidos no CI; esta primeira entrega não falha por meta.',
  '',
].join('\n');

console.log(linhas);
if (process.env['GITHUB_STEP_SUMMARY'] !== undefined) {
  appendFileSync(process.env['GITHUB_STEP_SUMMARY'], linhas);
}
