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
vi.mock('workbox-precaching', () => ({ precacheAndRoute: vi.fn() }));

vi.mock('workbox-routing', () => ({
  registerRoute: vi.fn(),
  NavigationRoute: class {},
  setCatchHandler: vi.fn(),
}));

vi.mock('workbox-strategies', () => ({
  CacheFirst: class {},
  NetworkFirst: class {},
  StaleWhileRevalidate: class {},
}));

vi.mock('workbox-expiration', () => ({ ExpirationPlugin: class {} }));
vi.mock('workbox-cacheable-response', () => ({ CacheableResponsePlugin: class {} }));

// Spy on window.addEventListener BEFORE importing sw.ts
const addEventListenerSpy = vi.spyOn(window, 'addEventListener');

// Import SW — triggers all registerRoute, setCatchHandler, addEventListener calls
// Importa o fonte (sw.ts). Sem a extensão, o Vite resolvia src/sw.js, que é a saída do `tsc -b` e pode estar desatualizada.
import '../sw.ts';
import { registerRoute, setCatchHandler } from 'workbox-routing';

describe('Service Worker', () => {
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
    it('deve chamar registerRoute com NavigationRoute', () => {
      const navCalls = (registerRoute as any).mock.calls.filter(
        (call: any[]) => !(call[0] instanceof RegExp),
      );
      expect(navCalls.length).toBeGreaterThan(0);
    });
  });
});
