import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { criarServidor, headersDoCaminho, type ConfigVercel } from '../../scripts/servidor-vercel.mjs';

type ConfigDaCentral = ConfigVercel & {
  framework?: string;
  buildCommand?: string;
  outputDirectory?: string;
  ignoreCommand?: string;
  git?: { deploymentEnabled?: Record<string, boolean> | boolean };
};

const raiz = resolve(__dirname, '../..');
const lerJson = (caminho: string) => JSON.parse(readFileSync(join(raiz, caminho), 'utf8')) as ConfigDaCentral;
const central = lerJson('apps/central/vercel.json');
const appAtual = lerJson('vercel.json');
const htmlDaCentral = readFileSync(join(raiz, 'apps/central/index.html'), 'utf8');

const csp = headersDoCaminho(central, '/')['content-security-policy'] ?? '';
const diretiva = (nome: string) =>
  (
    csp
      .split(';')
      .map((parte) => parte.trim())
      .find((parte) => parte.startsWith(`${nome} `)) ?? ''
  )
    .split(/\s+/)
    .slice(1);

let dist: string;
let servidor: Server;
let base: string;

beforeAll(async () => {
  dist = mkdtempSync(join(tmpdir(), 'dist-central-'));
  mkdirSync(join(dist, 'assets'));
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Central Máxima</title>');
  writeFileSync(join(dist, 'sw.js'), 'self.skipWaiting;');
  writeFileSync(join(dist, 'registerSW.js'), 'export {}');
  writeFileSync(join(dist, 'workbox-e9f0d124.js'), 'export {}');
  writeFileSync(join(dist, 'manifest.webmanifest'), '{}');
  writeFileSync(join(dist, 'assets', 'index-ABC123.js'), 'export {}');
  servidor = criarServidor(dist, central);
  await new Promise<void>((pronto) => servidor.listen(0, pronto));
  base = `http://localhost:${String((servidor.address() as AddressInfo).port)}`;
});

afterAll(() => {
  servidor.close();
  rmSync(dist, { recursive: true, force: true });
});

describe('issue 356 · D-505 · o apps/central tem projeto próprio na Vercel e nenhum projeto publica pelo Git', () => {
  it('a Central não publica pelo Git: o site sobe pelo pipeline, com o SHA da execução (D-998)', () => {
    expect(central.git?.deploymentEnabled).toBe(false);
    expect(central.ignoreCommand).toBeUndefined();
  });

  it('o app atual também deixa de publicar pelo Git; o pipeline é o único publicador', () => {
    expect(appAtual.git?.deploymentEnabled).toBe(false);
    expect(appAtual.ignoreCommand).toBeUndefined();
  });

  it('a Central constrói o próprio app (vite build do apps/central)', () => {
    expect(central).toMatchObject({ framework: 'vite', buildCommand: 'pnpm build', outputDirectory: 'dist' });
  });

  it('o vercel.json do app atual não conhece a Central (build, rotas e deploy do app atual iguais)', () => {
    expect(JSON.stringify(appAtual)).not.toMatch(/central/i);
    expect(appAtual.buildCommand).toBeUndefined();
    expect(appAtual.outputDirectory).toBeUndefined();
  });
});

describe('issue 356 · rotas e cache da Central na Vercel', () => {
  it('as rotas do app (carteira e fazenda) devolvem o index.html, sempre revalidado', async () => {
    for (const caminho of ['/', '/entrar', '/fazendas/5eed0003-0000-4000-8000-000000000001/pastos']) {
      const resposta = await fetch(`${base}${caminho}`);
      expect(resposta.status, caminho).toBe(200);
      expect(await resposta.text(), caminho).toContain('<title>Central Máxima</title>');
      expect(resposta.headers.get('cache-control'), caminho).toBe('public, max-age=0, must-revalidate');
    }
  });

  it('o service worker e os arquivos do PWA são servidos como estão, com escopo na raiz', async () => {
    const sw = await fetch(`${base}/sw.js`);
    expect(sw.headers.get('service-worker-allowed')).toBe('/');
    expect(await sw.text()).toBe('self.skipWaiting;');
    for (const caminho of ['/registerSW.js', '/workbox-e9f0d124.js']) {
      expect(await (await fetch(`${base}${caminho}`)).text(), caminho).toBe('export {}');
    }
  });

  it('assets com hash são imutáveis e chunk que não existe dá 404, não o index.html', async () => {
    expect((await fetch(`${base}/assets/index-ABC123.js`)).headers.get('cache-control')).toBe(
      'public, max-age=31536000, immutable',
    );
    expect((await fetch(`${base}/assets/index-VELHO.js`)).status).toBe(404);
  });
});

describe('issue 356 · ENG-170 · segurança da Central na Vercel', () => {
  it('toda resposta leva nosniff, referrer, HSTS e CSP', async () => {
    for (const caminho of ['/', '/sw.js', '/assets/index-ABC123.js']) {
      const resposta = await fetch(`${base}${caminho}`);
      expect(resposta.headers.get('x-content-type-options'), caminho).toBe('nosniff');
      expect(resposta.headers.get('referrer-policy'), caminho).toBe('strict-origin-when-cross-origin');
      expect(resposta.headers.get('strict-transport-security'), caminho).toBe('max-age=31536000');
      expect(resposta.headers.get('content-security-policy'), caminho).toContain("default-src 'self'");
    }
  });

  it('CSP: só script do próprio endereço, sem eval nem inline, sem frame e sem objeto', () => {
    expect(diretiva('script-src')).toEqual(["'self'"]);
    expect(htmlDaCentral).not.toMatch(/<script>/);
    expect(diretiva('frame-ancestors')).toEqual(["'none'"]);
    expect(diretiva('object-src')).toEqual(["'none'"]);
  });

  it('CSP libera o Supabase (API e tempo real), a ingestão do Sentry e as fontes do Google que o index.html usa', () => {
    expect(diretiva('connect-src')).toEqual([
      "'self'",
      'https://*.supabase.co',
      'wss://*.supabase.co',
      'https://*.ingest.sentry.io',
      'https://*.ingest.us.sentry.io',
    ]);
    expect(htmlDaCentral).toContain('https://fonts.googleapis.com/css2');
    expect(diretiva('style-src')).toContain('https://fonts.googleapis.com');
    expect(diretiva('font-src')).toContain('https://fonts.gstatic.com');
  });
});
