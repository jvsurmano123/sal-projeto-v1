import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { importsEstaticos } from './verificar-bundle.mjs';

export const LIMITE_INICIAL_KB = 250;

const SCRIPTS_INICIAIS = /<script[^>]+src="\/assets\/([^"]+\.js)"/g;

export function entradasDoIndex(dist) {
  const indice = join(dist, 'index.html');
  if (!existsSync(indice)) return null;
  return [...readFileSync(indice, 'utf8').matchAll(SCRIPTS_INICIAIS)].map((achado) => achado[1]);
}

export function grafoInicial(dist, entradas) {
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
  return gzipSync(readFileSync(caminho)).length;
}

const problema = (mensagem) => ({ arquivos: [], kb: 0, problemas: [mensagem] });

export function medirInicial(dist, { limiteKB = LIMITE_INICIAL_KB } = {}) {
  const entradas = entradasDoIndex(dist);
  if (entradas === null) return problema(`não existe ${join(dist, 'index.html')}; rode o build do app antes`);
  if (entradas.length === 0) {
    return problema(`${join(dist, 'index.html')} não tem <script type="module" src="/assets/*.js">`);
  }
  const arquivos = grafoInicial(dist, entradas);
  const ausentes = arquivos.filter((arquivo) => !existsSync(join(dist, 'assets', arquivo)));
  if (ausentes.length > 0) {
    return problema(`o bundle inicial cita arquivo que não existe em ${join(dist, 'assets')}: ${ausentes.join(', ')}`);
  }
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
  const resultado = medirInicial(dist);
  console.log(
    `JS inicial: ${resultado.arquivos.length} arquivo(s), ${resultado.kb.toFixed(1)} KB comprimido (limite ${LIMITE_INICIAL_KB} KB)`,
  );
  for (const mensagem of resultado.problemas) console.error(`ERRO: ${mensagem}`);
  if (resultado.problemas.length > 0) process.exit(1);
  console.log('ok: JS inicial dentro do orçamento (D-743, ENG-185)');
}
