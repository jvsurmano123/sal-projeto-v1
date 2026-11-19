import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { criarServidor, origemParaRegex, type ConfigVercel } from '../../scripts/servidor-vercel.mjs';

const raiz = resolve(__dirname, '../..');
const config = JSON.parse(readFileSync(join(raiz, 'vercel.json'), 'utf8')) as ConfigVercel;
const htmlFonte = readFileSync(join(raiz, 'index.html'), 'utf8');

const valorDe = (c: ConfigVercel, caminho: string, chave: string) => {
  let valor: string | undefined;
  for (const r of c.headers ?? []) {
    if (origemParaRegex(r.source).test(caminho)) {
      for (const h of r.headers) if (h.key.toLowerCase() === chave.toLowerCase()) valor = h.value;
    }
  }
  return valor;
};
const csp = valorDe(config, '/', 'Content-Security-Policy') ?? '';
const diretiva = (nome: string) =>
  (csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${nome} `)) ?? '').split(/\s+/).slice(1);

// ─── Servidor com as regras reais do vercel.json sobre uma "dist" de mentira ───
let dist: string;
let servidor: Server;
let base: string;

beforeAll(async () => {
  dist = mkdtempSync(join(tmpdir(), 'dist-'));
  mkdirSync(join(dist, 'assets'));
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>app</title>');
  writeFileSync(join(dist, 'sw.js'), 'self.skipWaiting;');
  writeFileSync(join(dist, 'manifest.webmanifest'), '{}');
  writeFileSync(join(dist, 'assets', 'index-ABC123.js'), 'export {}');
  servidor = criarServidor(dist, config);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  base = `http://localhost:${(servidor.address() as AddressInfo).port}`;
});
afterAll(() => {
  servidor.close();
  rmSync(dist, { recursive: true, force: true });
});

describe('cache (#11)', () => {
  it('/sw.js: sempre revalidado, escopo raiz e JavaScript', async () => {
    const r = await fetch(`${base}/sw.js`);
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate');
    expect(r.headers.get('service-worker-allowed')).toBe('/');
    expect(r.headers.get('content-type')).toMatch(/javascript/);
  });

  it('/index.html, a raiz e as rotas do app: sempre revalidados', async () => {
    for (const caminho of ['/', '/index.html', '/campo', '/manifest.webmanifest']) {
      const r = await fetch(`${base}${caminho}`);
      expect(r.status, caminho).toBe(200);
      expect(r.headers.get('cache-control'), caminho).toBe('public, max-age=0, must-revalidate');
    }
  });

  it('/assets/* (nome com hash): imutável por 1 ano, sem convivência com no-cache', async () => {
    const r = await fetch(`${base}/assets/index-ABC123.js`);
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
  });
});

describe('rotas e 404 (#11)', () => {
  it('rotas do app (SPA) devolvem o index.html, inclusive com ponto no último trecho (token de convite)', async () => {
    for (const caminho of ['/campo', '/pastos/importacao', '/convite/abc.def-123', '/pronto-para-o-campo']) {
      const r = await fetch(`${base}${caminho}`);
      expect(r.status, caminho).toBe(200);
      expect(r.headers.get('content-type'), caminho).toMatch(/text\/html/);
      expect(await r.text()).toContain('<title>app</title>');
    }
  });

  it('chunk que não existe no deploy: 404 de verdade, não index.html com 200', async () => {
    const r = await fetch(`${base}/assets/index-VELHO.js`);
    expect(r.status).toBe(404);
    expect(await r.text()).not.toContain('<title>app</title>');
  });

  it('sw.js ausente (erro de build): 404, não index.html disfarçado', async () => {
    const vazio = mkdtempSync(join(tmpdir(), 'dist-vazio-'));
    writeFileSync(join(vazio, 'index.html'), '<title>app</title>');
    const s = criarServidor(vazio, config);
    await new Promise<void>((ok) => s.listen(0, ok));
    const porta = (s.address() as AddressInfo).port;
    expect((await fetch(`http://localhost:${porta}/sw.js`)).status).toBe(404);
    expect((await fetch(`http://localhost:${porta}/manifest.webmanifest`)).status).toBe(404);
    expect((await fetch(`http://localhost:${porta}/campo`)).status).toBe(200);
    s.close();
    rmSync(vazio, { recursive: true, force: true });
  });
});

describe('segurança (#11)', () => {
  it('todas as respostas (inclusive o sw.js e os assets) levam nosniff, referrer, HSTS e CSP', async () => {
    for (const caminho of ['/', '/sw.js', '/assets/index-ABC123.js', '/campo']) {
      const r = await fetch(`${base}${caminho}`);
      expect(r.headers.get('x-content-type-options'), caminho).toBe('nosniff');
      expect(r.headers.get('referrer-policy'), caminho).toBe('strict-origin-when-cross-origin');
      expect(r.headers.get('strict-transport-security'), caminho).toMatch(/^max-age=31536000/);
      expect(r.headers.get('content-security-policy'), caminho).toContain("default-src 'self'");
    }
  });

  it('HSTS não usa includeSubDomains/preload (subdomínios do dono não foram verificados)', () => {
    const hsts = valorDe(config, '/', 'Strict-Transport-Security')!;
    expect(hsts).not.toMatch(/includeSubDomains|preload/i);
  });

  it('CSP: sem eval, sem script de terceiros, sem frame, sem objeto', () => {
    expect(diretiva('script-src')).not.toContain("'unsafe-eval'");
    expect(diretiva('script-src')).not.toContain("'unsafe-inline'");
    expect(diretiva('script-src').filter((v) => v.startsWith('http'))).toEqual([]);
    expect(diretiva('frame-ancestors')).toEqual(["'none'"]);
    expect(diretiva('object-src')).toEqual(["'none'"]);
    expect(diretiva('base-uri')).toEqual(["'self'"]);
  });

  it('CSP: o script inline do index.html (tema antes do CSS) está liberado pelo hash exato', () => {
    const inline = htmlFonte.match(/<script>([\s\S]*?)<\/script>/)![1];
    const hash = `'sha256-${createHash('sha256').update(inline).digest('base64')}'`;
    expect(diretiva('script-src')).toContain(hash);
  });

  it('CSP cobre toda origem externa que o código e o index.html realmente usam', () => {
    const fontes: string[] = [htmlFonte];
    const varrer = (pasta: string) => {
      for (const nome of readdirSync(pasta)) {
        const caminho = join(pasta, nome);
        if (statSync(caminho).isDirectory()) {
          if (nome === '__tests__') continue;
          varrer(caminho);
        } else if (/\.(ts|tsx)$/.test(nome) && nome !== 'DevComponents.tsx') {
          fontes.push(readFileSync(caminho, 'utf8'));
        }
      }
    };
    varrer(join(raiz, 'src'));
    const hosts = new Set<string>();
    for (const texto of fontes) for (const m of texto.matchAll(/https?:\/\/([a-z0-9.{}-]+\.[a-z]{2,})/gi)) hosts.add(m[1].replace('{s}.', ''));

    // Hosts que só aparecem em links de navegação (href/window.open), sem carregar nada na página.
    const apenasNavegacao = new Set(['www.google.com', 'www.openstreetmap.org', 'github.com', 'www.w3.org', 'example.com']);
    const permitido = (host: string) =>
      ['img-src', 'connect-src', 'style-src', 'font-src'].some((d) =>
        diretiva(d).some((v) => v.replace(/^https?:\/\//, '') === host || (v.startsWith('https://*.') && host.endsWith(v.slice(9)))),
      );
    const descobertos = [...hosts].filter((h) => !apenasNavegacao.has(h) && !h.endsWith('.supabase.co') && !h.includes('SEU-PROJETO'));
    const semCobertura = descobertos.filter((h) => !permitido(h));
    expect(semCobertura, `origens usadas pelo app e ausentes na CSP: ${semCobertura.join(', ')}`).toEqual([]);
    expect(descobertos).toEqual(expect.arrayContaining(['static-maps.yandex.ru', 'unpkg.com', 'fonts.googleapis.com']));
  });

  it('CSP: o service worker busca fontes, tiles e leaflet por fetch(): connect-src precisa listá-los', () => {
    for (const host of ['https://fonts.googleapis.com', 'https://fonts.gstatic.com', 'https://unpkg.com', 'https://*.tile.openstreetmap.org']) {
      expect(diretiva('connect-src'), host).toContain(host);
    }
    expect(diretiva('connect-src')).toEqual(expect.arrayContaining(['https://*.supabase.co', 'wss://*.supabase.co']));
  });
});

describe('um único gerenciador de pacotes (#11)', () => {
  it('só pnpm-lock.yaml, com packageManager declarado', () => {
    expect(existsSync(join(raiz, 'pnpm-lock.yaml'))).toBe(true);
    expect(existsSync(join(raiz, 'package-lock.json'))).toBe(false);
    expect(existsSync(join(raiz, 'yarn.lock'))).toBe(false);
    const pkg = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8')) as { packageManager?: string };
    expect(pkg.packageManager).toMatch(/^pnpm@/);
  });
});
