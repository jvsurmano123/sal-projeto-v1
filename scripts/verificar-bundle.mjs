// Confere o bundle INICIAL do build (issue #8): o que o navegador baixa para abrir a primeira tela.
//   pnpm run build && pnpm run verificar:bundle
// Falha (exit 1) se uma biblioteca pesada (exceljs, jsPDF, Leaflet, Recharts) entrar no grafo
// estático do entry, ou se o entry passar do limite. Essas bibliotecas devem ser carregadas só
// por import() dinâmico, em chunks `lib-*` definidos em vite.config.ts.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LIMITE_ENTRY_KB = 500;
export const CHUNKS_PROIBIDOS_NO_INICIO = ['lib-exceljs', 'lib-pdf', 'lib-leaflet', 'lib-charts'];

const IMPORT_ESTATICO = /(?:^|[;}\s])(?:import|export)\s*(?:[^'"`;()]*?\s*from\s*)?["']\.\/([^"']+\.js)["']/g;

/** Arquivos .js que `arquivo` importa de forma ESTÁTICA (import dinâmico `import()` fica de fora). */
export function importsEstaticos(codigo) {
  const achados = new Set();
  for (const m of codigo.matchAll(IMPORT_ESTATICO)) achados.add(m[1]);
  return [...achados];
}

export function analisarBundle(dist, { limiteEntryKB = LIMITE_ENTRY_KB } = {}) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const entry = html.match(/<script[^>]+src="\/assets\/([^"]+\.js)"/)?.[1];
  if (!entry) return { problemas: ['index.html sem script de entrada'], entry: null, grafo: [], bytesInicial: 0 };

  const grafo = new Set([entry]);
  const fila = [entry];
  while (fila.length) {
    const atual = fila.pop();
    const caminho = join(dist, 'assets', atual);
    if (!existsSync(caminho)) continue;
    for (const filho of importsEstaticos(readFileSync(caminho, 'utf8'))) {
      if (!grafo.has(filho)) {
        grafo.add(filho);
        fila.push(filho);
      }
    }
  }

  const bytesInicial = [...grafo].reduce((soma, f) => {
    const c = join(dist, 'assets', f);
    return soma + (existsSync(c) ? statSync(c).size : 0);
  }, 0);

  const problemas = [];
  for (const arquivo of grafo) {
    for (const nome of CHUNKS_PROIBIDOS_NO_INICIO) {
      if (arquivo.startsWith(`${nome}-`)) problemas.push(`${arquivo} está no bundle inicial (deve ser carregado por import())`);
    }
  }
  const entryKB = statSync(join(dist, 'assets', entry)).size / 1024;
  if (entryKB > limiteEntryKB) {
    problemas.push(`entry ${entry} tem ${entryKB.toFixed(0)} kB (limite ${limiteEntryKB} kB)`);
  }
  return { entry, entryKB, grafo: [...grafo], bytesInicial, problemas };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
  const r = analisarBundle(dist);
  if (r.entry) {
    console.log(`entry: ${r.entry} (${r.entryKB.toFixed(1)} kB)`);
    console.log(`bundle inicial: ${r.grafo.length} arquivos, ${(r.bytesInicial / 1024).toFixed(1)} kB`);
  }
  if (r.problemas.length) {
    for (const p of r.problemas) console.error(`ERRO: ${p}`);
    process.exit(1);
  }
  console.log('ok: nenhuma biblioteca pesada no bundle inicial');
}
