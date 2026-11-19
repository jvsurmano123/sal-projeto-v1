// Emulador mínimo do comportamento da Vercel para o vercel.json do projeto (issue #11):
//   1. aplica os `headers` cujo `source` casa com o caminho (os de baixo sobrescrevem os de cima);
//   2. serve o arquivo do build se ele existir (a Vercel olha o sistema de arquivos ANTES dos rewrites);
//   3. senão aplica o primeiro `rewrite` que casa;
//   4. senão responde 404.
// Serve para testar headers/rotas localmente (curl, Playwright). Não substitui a Vercel: a tradução
// oficial de `vercel.json` foi conferida com `vercel build` (ver PR).
//   node scripts/servidor-vercel.mjs [porta]   (depois de `pnpm exec vite build`)
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const escaparRegex = (c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** `source` da Vercel (caminho com grupos regex entre parênteses) → RegExp ancorada. */
export function origemParaRegex(source) {
  let saida = '';
  let i = 0;
  while (i < source.length) {
    if (source[i] === '(') {
      let profundidade = 0;
      let j = i;
      for (; j < source.length; j++) {
        if (source[j] === '\\') {
          j++;
          continue;
        }
        if (source[j] === '(') profundidade++;
        if (source[j] === ')' && --profundidade === 0) break;
      }
      saida += source.slice(i, j + 1);
      i = j + 1;
    } else {
      saida += escaparRegex(source[i]);
      i++;
    }
  }
  return new RegExp(`^${saida}$`);
}

export function headersDoCaminho(config, caminho) {
  const resultado = {};
  for (const regra of config.headers ?? []) {
    if (origemParaRegex(regra.source).test(caminho)) {
      for (const { key, value } of regra.headers) resultado[key.toLowerCase()] = value;
    }
  }
  return resultado;
}

function arquivoDoBuild(dist, caminho) {
  const relativo = normalize(decodeURIComponent(caminho)).replace(/^([/\\])+/, '');
  const alvo = resolve(dist, relativo);
  if (!alvo.startsWith(resolve(dist))) return null;
  if (existsSync(alvo) && statSync(alvo).isFile()) return alvo;
  const indice = join(alvo, 'index.html');
  return existsSync(indice) ? indice : null;
}

/** Decide a resposta para um caminho: `{ status, arquivo?, headers }`. */
export function resolverRequisicao(dist, config, caminho) {
  const headers = headersDoCaminho(config, caminho);
  let arquivo = arquivoDoBuild(dist, caminho);
  if (!arquivo) {
    const rewrite = (config.rewrites ?? []).find((r) => origemParaRegex(r.source).test(caminho));
    if (rewrite) arquivo = arquivoDoBuild(dist, rewrite.destination);
  }
  if (!arquivo) return { status: 404, headers };
  return { status: 200, arquivo, headers };
}

export function criarServidor(dist, config) {
  return createServer((req, res) => {
    const caminho = new URL(req.url ?? '/', 'http://localhost').pathname;
    const r = resolverRequisicao(dist, config, caminho);
    if (r.status === 404) {
      res.writeHead(404, { ...r.headers, 'content-type': 'text/html; charset=utf-8' });
      res.end('<h1>404: NOT_FOUND</h1>');
      return;
    }
    res.writeHead(200, { ...r.headers, 'content-type': TIPOS[extname(r.arquivo)] ?? 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : readFileSync(r.arquivo));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const config = JSON.parse(readFileSync(join(raiz, 'vercel.json'), 'utf8'));
  const porta = Number(process.argv[2] ?? 4173);
  criarServidor(join(raiz, 'dist'), config).listen(porta, () => {
    console.log(`Servindo dist/ com as regras do vercel.json em http://localhost:${porta}`);
  });
}
