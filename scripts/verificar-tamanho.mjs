import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { importsEstaticos } from './verificar-bundle.mjs';

export const LIMITE_INICIAL_KB = 250;

const SCRIPTS_INICIAIS = /<script[^>]+src="\/assets\/([^"]+\.js)"/g;

export function grafoInicial(dist) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const entradas = [...html.matchAll(SCRIPTS_INICIAIS)].map((achado) => achado[1]);
  const grafo = new Set(entradas);
  const fila = [...entradas];
  while (fila.length > 0) {
    const atual = fila.pop();
    const caminho = join(dist, 'assets', atual);
    if (!existsSync(caminho)) continue;
    for (const filho of importsEstaticos(readFileSync(caminho, 'utf8'))) {
      if (grafo.has(filho)) continue;
      grafo.add(filho);
      fila.push(filho);
    }
  }
  return [...grafo];
}

export function tamanhoComprimido(dist, arquivo) {
  const caminho = join(dist, 'assets', arquivo);
  return existsSync(caminho) ? gzipSync(readFileSync(caminho)).length : 0;
}

export function medirInicial(dist, { limiteKB = LIMITE_INICIAL_KB } = {}) {
  const arquivos = grafoInicial(dist);
  const bytes = arquivos.reduce((soma, arquivo) => soma + tamanhoComprimido(dist, arquivo), 0);
  const kb = bytes / 1024;
  const problemas =
    kb > limiteKB
      ? [`JS inicial tem ${kb.toFixed(0)} KB comprimido (limite ${limiteKB} KB); divida a rota por import() dinâmico`]
      : [];
  return { arquivos, kb, problemas };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
  const dist = resolve(process.argv[2] ?? join(raiz, 'apps', 'central', 'dist'));
  if (!existsSync(join(dist, 'index.html'))) {
    console.error(`ERRO: ${join(dist, 'index.html')} não existe; rode o build do app antes.`);
    process.exit(1);
  }
  const resultado = medirInicial(dist);
  console.log(
    `JS inicial: ${resultado.arquivos.length} arquivo(s), ${resultado.kb.toFixed(1)} KB comprimido (limite ${LIMITE_INICIAL_KB} KB)`,
  );
  for (const problema of resultado.problemas) console.error(`ERRO: ${problema}`);
  if (resultado.problemas.length > 0) process.exit(1);
  console.log('ok: JS inicial dentro do orçamento (D-743, ENG-185)');
}
