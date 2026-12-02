import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PASTAS_PADRAO = ['packages/dominio/src', 'packages/aplicacao/src', 'packages/contratos/src'];
const IMPORT_RELATIVO = /((?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+|\bvi\.mock\(\s*)['"])(\.{1,2}\/[^'"]*)(['"])/g;
const EXTENSAO_DE_CODIGO = /\.(ts|tsx|js|mjs|cjs|json|css)$/;

const modoConferir = process.argv.includes('--conferir');
const pastas = process.argv.slice(2).filter((argumento) => !argumento.startsWith('--'));

const arquivosTs = (pasta) =>
  readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    if (nome === 'node_modules') return [];
    if (statSync(caminho).isDirectory()) return arquivosTs(caminho);
    return /\.tsx?$/.test(nome) ? [caminho] : [];
  });

const alvoComExtensao = (arquivo, alvo) => {
  if (EXTENSAO_DE_CODIGO.test(alvo)) return undefined;
  const base = normalize(join(dirname(arquivo), alvo));
  if (existsSync(`${base}.ts`)) return `${alvo}.ts`;
  if (existsSync(`${base}.tsx`)) return `${alvo}.tsx`;
  if (existsSync(join(base, 'index.ts'))) return `${alvo.replace(/\/$/, '')}/index.ts`;
  return undefined;
};

const converter = (arquivo) => {
  const original = readFileSync(arquivo, 'utf8');
  let trocas = 0;
  const convertido = original.replace(IMPORT_RELATIVO, (trecho, inicio, alvo, fim) => {
    const novo = alvoComExtensao(arquivo, alvo);
    if (!novo) return trecho;
    trocas += 1;
    return `${inicio}${novo}${fim}`;
  });
  if (trocas > 0 && !modoConferir) writeFileSync(arquivo, convertido);
  return trocas;
};

const resultados = (pastas.length > 0 ? pastas : PASTAS_PADRAO)
  .map((pasta) => resolve(RAIZ, pasta))
  .filter((pasta) => existsSync(pasta))
  .flatMap(arquivosTs)
  .map((arquivo) => ({ arquivo: relative(RAIZ, arquivo), trocas: converter(arquivo) }))
  .filter(({ trocas }) => trocas > 0);

const total = resultados.reduce((soma, { trocas }) => soma + trocas, 0);

if (modoConferir && total > 0) {
  for (const { arquivo, trocas } of resultados) console.error(`${arquivo}: ${trocas} import(s) sem extensão`);
  console.error('ERRO: rode pnpm extensoes:ts para pôr .ts nos imports relativos (o edge-runtime não aceita sem extensão).');
  process.exit(1);
}

console.log(`ok: ${total} import(s) relativo(s) ${modoConferir ? 'sem extensão' : 'convertido(s)'} em ${resultados.length} arquivo(s)`);
