import { describe, it, expect, vi, afterAll } from 'vitest';

// =============================================================================
// Service Worker Tests
// =============================================================================
// Tests validate service worker configuration by inspecting workbox calls
// and window.addEventListener registrations made when sw.ts is imported.
//
// IMPORTANT: Do NOT replace `self` globally — jsdom shares `self`/`window`.
// Instead, spy on the real window object.

// Set up __WB_MANIFEST on the global self (needed by sw.ts at import time)
const originalSelf = globalThis.self as any;
originalSelf.__WB_MANIFEST = [];
// sw.ts calls self.clients.claim() — set up clients on the window
originalSelf.clients = {
  claim: () => Promise.resolve(),
  matchAll: () => Promise.resolve([]),
};

// Mock workbox modules
// Handler sentinela devolvido por createHandlerBoundToURL, para conferir que a
// rota de navegação usa exatamente ele.
const { handlerDoIndex, respostaDoPrecache } = vi.hoisted(() => ({
  handlerDoIndex: { sentinela: 'handler-index-html' },
  respostaDoPrecache: { sentinela: 'index-do-precache' },
}));

vi.mock('workbox-precaching', () => ({
  precacheAndRoute: vi.fn(),
  createHandlerBoundToURL: vi.fn(() => handlerDoIndex),
  matchPrecache: vi.fn(async () => respostaDoPrecache),
  cleanupOutdatedCaches: vi.fn(),
}));

vi.mock('workbox-routing', () => ({
  registerRoute: vi.fn(),
  // Guarda os argumentos para o teste inspecionar handler e opções.
  NavigationRoute: class {
    handler: unknown;
    opcoes: { allowlist?: RegExp[]; denylist?: RegExp[] } | undefined;
    constructor(handler: unknown, opcoes?: { allowlist?: RegExp[]; denylist?: RegExp[] }) {
      this.handler = handler;
      this.opcoes = opcoes;
    }
  },
  setCatchHandler: vi.fn(),
}));

vi.mock('workbox-strategies', () => ({
  CacheFirst: class {},
  NetworkFirst: class {},
  StaleWhileRevalidate: class {},
}));

vi.mock('workbox-expiration', () => ({ ExpirationPlugin: class {} }));
vi.mock('workbox-cacheable-response', () => ({ CacheableResponsePlugin: class {} }));

// Spy no addEventListener real da window ANTES de importar o sw.ts. Os imports
// são içados (hoisted), então o spy precisa nascer em vi.hoisted para existir
// quando o sw.ts registrar seus handlers. Chama o original (listener real).
const addEventListenerSpy = vi.hoisted(() => vi.spyOn(globalThis, 'addEventListener'));

// Import SW — triggers all registerRoute, setCatchHandler, addEventListener calls
// Importa o fonte (sw.ts). Sem a extensão, o Vite resolvia src/sw.js, que é a saída do `tsc -b` e pode estar desatualizada.
// Import dinâmico com caminho em variável: o sw.ts é tipado com lib WebWorker (tsconfig.sw.json)
// e não pode entrar no programa de tipos de teste (lib DOM), senão geraria falsos erros.
const caminhoDoSw = '../sw.ts';
await import(/* @vite-ignore */ caminhoDoSw);
import { registerRoute, setCatchHandler, NavigationRoute } from 'workbox-routing';
import { createHandlerBoundToURL, matchPrecache, cleanupOutdatedCaches } from 'workbox-precaching';

/** Catch handler registrado pelo sw.ts (tipado só com o que o teste usa). */
type CatchHandlerDoSw = (opcoes: { request: { destination: string } }) => Promise<unknown>;
const catchHandlerDoSw = (): CatchHandlerDoSw =>
  vi.mocked(setCatchHandler).mock.calls[0][0] as unknown as CatchHandlerDoSw;

interface RotaDeNavegacaoMock {
  handler: unknown;
  opcoes: { allowlist?: RegExp[]; denylist: RegExp[] };
}

describe('Service Worker', () => {
  it('limpa os precaches de versões antigas (cleanupOutdatedCaches)', () => {
    expect(cleanupOutdatedCaches).toHaveBeenCalledTimes(1);
  });

  afterAll(() => {
    addEventListenerSpy.mockRestore();
    delete originalSelf.__WB_MANIFEST;
    delete originalSelf.clients;
  });

  describe('setCatchHandler', () => {
    it('deve registrar catch handler com função de fallback', () => {
      expect(setCatchHandler).toHaveBeenCalled();
      expect(setCatchHandler).toHaveBeenCalledWith(expect.any(Function));
    });

    it('documento que falhar recebe o index.html do PRECACHE', async () => {
      const resposta = await catchHandlerDoSw()({ request: { destination: 'document' } });
      expect(matchPrecache).toHaveBeenCalledWith('/index.html');
      expect(resposta).toBe(respostaDoPrecache);
    });

    it('outros recursos falham normalmente (Response.error)', async () => {
      const erro = { tipo: 'erro' };
      const spyErro = vi.spyOn(Response, 'error').mockReturnValue(erro as unknown as Response);
      const resposta = await catchHandlerDoSw()({ request: { destination: 'image' } });
      expect(resposta).toBe(erro);
      spyErro.mockRestore();
    });
  });

  describe('clients.claim', () => {
    it('deve registrar handler do evento activate', () => {
      expect(addEventListenerSpy).toHaveBeenCalledWith(
        'activate',
        expect.any(Function),
      );
    });

    it('deve chamar waitUntil no handler activate', () => {
      const activateCall = addEventListenerSpy.mock.calls.find(
        (call: any[]) => call[0] === 'activate',
      );
      expect(activateCall).toBeTruthy();
      if (!activateCall) return;

      const handler = activateCall[1] as Function;
      const waitUntil = vi.fn();
      handler({ waitUntil });
      // The handler calls event.waitUntil(self.clients.claim())
      expect(waitUntil).toHaveBeenCalled();
    });

    it('deve apagar os caches obsoletos (pages-cache e supabase-api-cache) no activate', async () => {
      const activateCall = addEventListenerSpy.mock.calls.find(
        (call) => call[0] === 'activate',
      );
      expect(activateCall).toBeTruthy();
      if (!activateCall) return;

      const global = globalThis as unknown as { caches: unknown };
      const cachesOriginal = global.caches;
      const deletar = vi.fn(() => Promise.resolve(true));
      global.caches = { delete: deletar };
      try {
        const handler = activateCall[1] as unknown as (evento: {
          waitUntil: (p: Promise<unknown>) => void;
        }) => void;
        let promessa: Promise<unknown> | undefined;
        handler({ waitUntil: (p: Promise<unknown>) => { promessa = p; } });
        await promessa;
        expect(deletar).toHaveBeenCalledWith('pages-cache');
        expect(deletar).toHaveBeenCalledWith('supabase-api-cache');
      } finally {
        global.caches = cachesOriginal;
      }
    });
  });

  describe('Cache Strategies', () => {
    it('não deve cachear REST/Auth do Supabase no SW (offline fica com o CacheEngine)', () => {
      const supabasePattern = /supabase/i;
      const supabaseCalls = (registerRoute as any).mock.calls.filter(
        (call: any[]) => {
          const pattern = call[0];
          return pattern instanceof RegExp && supabasePattern.test(pattern.source);
        },
      );
      expect(supabaseCalls).toHaveLength(0);
    });

    it('deve usar CacheFirst para OpenStreetMap tiles', () => {
      const osmPattern = /openstreetmap/i;
      const osmCalls = (registerRoute as any).mock.calls.filter(
        (call: any[]) => {
          const pattern = call[0];
          return pattern instanceof RegExp && osmPattern.test(pattern.source);
        },
      );
      expect(osmCalls.length).toBeGreaterThan(0);
    });
  });

  describe('Background Sync Tags', () => {
    it('não deve registrar o listener morto de Background Sync', () => {
      const syncCall = addEventListenerSpy.mock.calls.find(
        (call: any[]) => call[0] === 'sync',
      );
      expect(syncCall).toBeUndefined();
    });
  });

  describe('SKIP_WAITING', () => {
    it('deve registrar handler para evento message', () => {
      const messageCall = addEventListenerSpy.mock.calls.find(
        (call: any[]) => call[0] === 'message',
      );
      expect(messageCall).toBeTruthy();
    });

    it('deve chamar skipWaiting ao receber SKIP_WAITING', () => {
      const messageCall = addEventListenerSpy.mock.calls.find(
        (call: any[]) => call[0] === 'message',
      );
      expect(messageCall).toBeTruthy();
      if (!messageCall) return;

      const handler = messageCall[1] as Function;
      // Set up skipWaiting mock on self (window) before calling handler
      originalSelf.skipWaiting = vi.fn();

      handler({ data: { type: 'SKIP_WAITING' } });
      expect(originalSelf.skipWaiting).toHaveBeenCalled();

      delete originalSelf.skipWaiting;
    });

    it('não deve chamar skipWaiting com mensagem não-SKIP_WAITING', () => {
      const messageCall = addEventListenerSpy.mock.calls.find(
        (call: any[]) => call[0] === 'message',
      );
      expect(messageCall).toBeTruthy();
      if (!messageCall) return;

      const handler = messageCall[1] as Function;
      originalSelf.skipWaiting = vi.fn();

      handler({ data: { type: 'OTHER' } });
      expect(originalSelf.skipWaiting).not.toHaveBeenCalled();

      delete originalSelf.skipWaiting;
    });
  });

  describe('Navigation Route', () => {
    const rotaDeNavegacao = () =>
      vi
        .mocked(registerRoute)
        .mock.calls.map((call) => call[0] as unknown)
        .find((rota) => rota instanceof NavigationRoute) as unknown as RotaDeNavegacaoMock;

    it('deve registrar um NavigationRoute', () => {
      expect(rotaDeNavegacao()).toBeTruthy();
    });

    it('deve servir o index.html do PRECACHE (createHandlerBoundToURL), não NetworkFirst', () => {
      expect(createHandlerBoundToURL).toHaveBeenCalledWith('/index.html');
      expect(rotaDeNavegacao().handler).toBe(handlerDoIndex);
    });

    it('não deve mandar chamadas de /api para o index.html', () => {
      const { denylist } = rotaDeNavegacao().opcoes;
      expect(denylist).toHaveLength(1);
      expect(denylist[0].source).toBe('^\\/api');
      expect(denylist[0].test('/api/algo')).toBe(true);
      expect(denylist[0].test('/campo')).toBe(false);
    });
  });
});
