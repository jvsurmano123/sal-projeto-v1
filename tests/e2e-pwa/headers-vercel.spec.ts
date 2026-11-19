/**
 * Valida em Chromium real o build servido com as regras do vercel.json (issue #11):
 * headers de cache, service worker, rotas SPA, offline e a CSP contra o que o app carrega.
 * O servidor é o emulador de scripts/servidor-vercel.mjs (a tradução oficial do vercel.json
 * foi conferida com `vercel build`).
 *
 * Rodar: PW_CHROMIUM=/usr/bin/google-chrome npx playwright test -c playwright.pwa.config.ts headers-vercel
 */
import { test, expect, type BrowserContext } from '@playwright/test';
import { execSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarServidor } from '../../scripts/servidor-vercel.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
let servidor: Server;
let base = '';

test.beforeAll(async () => {
  const dist = mkdtempSync(join(tmpdir(), 'sal-vercel-'));
  execSync(`npx vite build --outDir "${dist}" --emptyOutDir`, { cwd: RAIZ, stdio: 'ignore' });
  const config = JSON.parse(readFileSync(join(RAIZ, 'vercel.json'), 'utf8'));
  servidor = criarServidor(dist, config);
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  base = `http://localhost:${(servidor.address() as AddressInfo).port}`;
});
test.afterAll(() => servidor?.close());

/** Responde qualquer pedido externo com algo vazio (e conta os que chegaram à rede). */
async function simularInternet(context: BrowserContext, acessos: string[]) {
  await context.route(/^https:\/\/(?!localhost)/, async (route) => {
    const url = route.request().url();
    acessos.push(url);
    if (/\.png/.test(url) || url.includes('static-maps')) {
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64'),
      });
    } else if (url.includes('fonts.googleapis.com') || url.endsWith('.css')) {
      await route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    } else {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    }
  });
}

test('SW, offline, rotas SPA e CSP sem violação no que o app realmente carrega', async ({ browser }) => {
  const context = await browser.newContext();
  const acessos: string[] = [];
  await simularInternet(context, acessos);
  await context.addInitScript(() => {
    (window as unknown as { __violacoes: string[] }).__violacoes = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      (window as unknown as { __violacoes: string[] }).__violacoes.push(`${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber} ${e.sample}`);
    });
  });
  const page = await context.newPage();
  const violacoesDeConsole: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Refused to/i.test(m.text())) violacoesDeConsole.push(m.text());
  });

  // 1. Tela inicial (sem sessão → login): app sobe, tema inline roda, headers vieram.
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  const resposta = await page.goto(`${base}/`);
  expect(resposta!.headers()['cache-control']).toBe('public, max-age=0, must-revalidate');
  expect(resposta!.headers()['content-security-policy']).toContain("default-src 'self'");
  await expect(page.locator('#root > *').first()).toBeAttached({ timeout: 30_000 });
  // O script inline do index.html (tema) está liberado pelo hash: nenhuma violação na carga.
  const naCarga = await page.evaluate(() => (window as unknown as { __violacoes: string[] }).__violacoes);
  expect(naCarga, `violações na carga: ${naCarga.join(' | ')}`).toEqual([]);

  // 2. Service worker instala e ativa servido com os headers.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const swUrl = await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.scriptURL);
  expect(swUrl).toBe(`${base}/sw.js`);

  // 3. Depois de controlada pelo SW: recarrega e abre SEM internet, inclusive numa rota interna.
  await page.reload();
  await context.setOffline(true);
  await page.goto(`${base}/campo`);
  await expect(page.locator('#root > *').first()).toBeAttached({ timeout: 30_000 });
  await context.setOffline(false);

  // 4. Sondas: tudo que o app usa passa; o que não está na lista é barrado (controle).
  await page.evaluate(() => {
    const w = window as unknown as { __violacoes: string[] };
    w.__violacoes.length = 0;
  });
  const resultado = await page.evaluate(async () => {
    const w = window as unknown as { __violacoes: string[] };
    const carregarImagem = (src: string) =>
      new Promise<string>((ok) => {
        const img = new Image();
        img.onload = () => ok('ok');
        img.onerror = () => ok('erro');
        img.src = src;
      });
    const buscar = (url: string) => fetch(url, { mode: 'no-cors' }).then(() => 'ok', () => 'erro');
    const espera = () => new Promise((r) => setTimeout(r, 400));

    await carregarImagem('https://a.tile.openstreetmap.org/1/1/1.png');
    await carregarImagem('https://static-maps.yandex.ru/1.x/?ll=1,1');
    await carregarImagem('data:image/gif;base64,R0lGODlhAQABAAAAACw=');
    await buscar('https://abcdefghij.supabase.co/rest/v1/lotes');
    await buscar('https://b.tile.openstreetmap.org/2/2/2.png'); // via SW (connect-src do sw.js)
    await buscar('https://fonts.gstatic.com/s/inter/v1/x.woff2');
    try {
      new WebSocket('wss://abcdefghij.supabase.co/realtime/v1/websocket').close();
    } catch {
      /* só queremos ver se a CSP reclama */
    }
    await espera();
    const permitidas = [...w.__violacoes];
    w.__violacoes.length = 0;

    // Controles: precisam ser barrados.
    await carregarImagem('https://evil.example/x.png');
    await buscar('https://evil.example/dados');
    const s = document.createElement('script');
    s.textContent = 'window.__injetado = true';
    document.body.appendChild(s);
    try {
      new Function('return 1')();
    } catch {
      /* eval barrado */
    }
    await espera();
    return { permitidas, barradas: [...w.__violacoes], injetado: (window as unknown as { __injetado?: boolean }).__injetado === true };
  });

  expect(resultado.permitidas, `violações inesperadas: ${resultado.permitidas.join(' | ')}`).toEqual([]);
  expect(resultado.barradas.some((v) => v.includes('evil.example'))).toBe(true);
  expect(resultado.barradas.some((v) => v.startsWith('script-src'))).toBe(true);
  expect(resultado.injetado).toBe(false);
  // O pedido do SW (connect-src do sw.js) chegou à rede: o service worker consegue buscar tiles.
  expect(acessos.some((u) => u.includes('b.tile.openstreetmap.org'))).toBe(true);
  expect(acessos.some((u) => u.includes('evil.example'))).toBe(false);

  // Nada na carga normal do app foi barrado (ignora a nossa injeção de teste e o SRI do leaflet.css simulado).
  const doApp = violacoesDeConsole.filter((m) => !m.includes('evil.example') && !m.includes('eval') && !m.includes('inline'));
  expect(doApp, doApp.join('\n')).toEqual([]);
  await context.close();
});
