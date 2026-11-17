/**
 * Teste e2e da atualização do PWA (registerType: 'prompt') num Chromium real.
 *
 * Simula um deploy novo sem gerar dois builds:
 *   - versão A = build atual, com <meta name="versao-teste" content="A">
 *   - versão B = cópia da A com a meta "B" e a revisão do index.html trocada no sw.js
 *     (o navegador vê um sw.js diferente → instala o SW novo, que fica esperando)
 * Um servidor local serve A e, no meio do teste, passa a servir B.
 *
 * Rodar: npx playwright test -c playwright.pwa.config.ts
 */
import { test, expect } from '@playwright/test';
import { execSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PORTA = 4181;
const URL_BASE = `http://localhost:${PORTA}`;

let pastaA = '';
let pastaB = '';
let servindo: 'A' | 'B' = 'A';
let servidor: Server;

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function marcarVersao(pasta: string, versao: string) {
  const arquivo = join(pasta, 'index.html');
  const html = readFileSync(arquivo, 'utf8');
  writeFileSync(arquivo, html.replace('<head>', `<head><meta name="versao-teste" content="${versao}">`));
}

test.beforeAll(async () => {
  const base = mkdtempSync(join(tmpdir(), 'sal-pwa-'));
  pastaA = join(base, 'a');
  pastaB = join(base, 'b');
  execSync(`npx vite build --outDir "${pastaA}" --emptyOutDir`, { cwd: RAIZ, stdio: 'ignore' });
  cpSync(pastaA, pastaB, { recursive: true });
  marcarVersao(pastaA, 'A');
  marcarVersao(pastaB, 'B');

  const swB = join(pastaB, 'sw.js');
  const sw = readFileSync(swB, 'utf8');
  // Manifesto do Workbox: {"revision":"<hash>","url":"index.html"} (chaves podem vir sem aspas)
  const trocado = sw.replace(
    /(["']?revision["']?\s*:\s*["'])([^"']+)(["']\s*,\s*["']?url["']?\s*:\s*["']index\.html["'])/,
    (_m, antes, revisao, depois) => `${antes}${revisao}-b${depois}`,
  );
  if (trocado === sw) throw new Error('Não achei a revisão do index.html no sw.js gerado');
  writeFileSync(swB, trocado);

  servidor = createServer((req, res) => {
    const raiz = servindo === 'A' ? pastaA : pastaB;
    const caminho = decodeURIComponent((req.url ?? '/').split('?')[0]);
    let arquivo = join(raiz, caminho);
    if (!existsSync(arquivo) || statSync(arquivo).isDirectory()) arquivo = join(raiz, 'index.html');
    res.setHeader('Content-Type', TIPOS[extname(arquivo)] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.end(readFileSync(arquivo));
  });
  await new Promise<void>((ok) => servidor.listen(PORTA, '127.0.0.1', ok));
});

test.afterAll(async () => {
  await new Promise<void>((ok) => servidor?.close(() => ok()));
});

const versaoNaTela = (page: import('@playwright/test').Page) =>
  page.locator('meta[name="versao-teste"]').getAttribute('content');

test('versão nova espera o usuário e só entra ao tocar em "Atualizar"', async ({ page }) => {
  servindo = 'A';
  await page.goto(URL_BASE);
  // Primeiro acesso: o SW instala e assume a página (clients.claim no activate).
  // Este é o caso difícil: a versão nova chega na MESMA sessão da instalação, quando o
  // vite-plugin-pwa não recarrega sozinho (por isso o app escuta controllerchange).
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30_000 });
  expect(await versaoNaTela(page)).toBe('A');
  await expect(page.getByText('Nova versão disponível')).toHaveCount(0);

  // Deploy novo: o servidor passa a entregar a versão B; o app verifica (como faz a cada hora
  // ou ao voltar para a frente)
  servindo = 'B';
  await page.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration();
    await r?.update();
  });

  // O aviso aparece e a página continua na versão A (não recarrega sozinha)
  await expect(page.getByText('Nova versão disponível')).toBeVisible({ timeout: 30_000 });
  const temSwEsperando = await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
  expect(temSwEsperando).toBe(true);
  await page.waitForTimeout(3_000);
  expect(await versaoNaTela(page)).toBe('A');

  // "Atualizar" → SKIP_WAITING → SW novo assume → a página recarrega na versão B
  const logs: string[] = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  await page.getByRole('button', { name: 'Atualizar' }).click();
  await expect
    .poll(
      async () => {
        try {
          return await versaoNaTela(page);
        } catch {
          return 'recarregando';
        }
      },
      { timeout: 30_000, message: `console:\n${logs.join('\n')}` },
    )
    .toBe('B');
  const depois = await page.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration();
    return { esperando: !!r?.waiting, controlado: !!navigator.serviceWorker.controller };
  });
  expect(depois).toEqual({ esperando: false, controlado: true });
  await expect(page.getByText('Nova versão disponível')).toHaveCount(0);
});

test('"Agora não" esconde o aviso e a versão nova continua esperando', async ({ page }) => {
  servindo = 'A';
  await page.goto(URL_BASE);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30_000 });

  servindo = 'B';
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
  await expect(page.getByText('Nova versão disponível')).toBeVisible({ timeout: 30_000 });

  await page.getByRole('button', { name: 'Agora não' }).click();
  await expect(page.getByText('Nova versão disponível')).toHaveCount(0);
  expect(await versaoNaTela(page)).toBe('A');

  // Ao abrir o app de novo, o aviso volta (o SW novo segue esperando)
  await page.reload();
  await expect(page.getByText('Nova versão disponível')).toBeVisible({ timeout: 30_000 });
});
