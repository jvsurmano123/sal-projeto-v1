import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { resetIdbStore } from './setup';

// =============================================================================
// Connectivity Tests
// =============================================================================
import {
  checkConnectivity,
  onConnectivityChanged,
  getLastKnownConnectivity,
} from '@/utils/offline';

describe('Connectivity', () => {
  beforeEach(() => {
    resetIdbStore();
    // checkConnectivity pinga o Supabase (temInternetDeVerdade), que lê a URL do env.
    vi.stubEnv('VITE_SUPABASE_URL', 'https://teste.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'chave-anon-teste');
    // Reset navigator.onLine to true
    Object.defineProperty(navigator, 'onLine', {
      value: true,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('checkConnectivity', () => {
    it('deve retornar true quando fetch é bem-sucedido', async () => {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
      
      // Mock global.fetch to succeed
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(null, { status: 200 }),
      );

      const result = await checkConnectivity();
      expect(result).toBe(true);
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining('https://teste.supabase.co/auth/v1/health'),
        expect.objectContaining({ method: 'GET' }),
      );

      fetchSpy.mockRestore();
    });

    it('deve retornar false quando navigator.onLine é false', async () => {
      Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });

      const result = await checkConnectivity();
      expect(result).toBe(false);
    });

    it('deve retornar false quando fetch falha', async () => {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
      
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(
        new Error('Network error'),
      );

      const result = await checkConnectivity();
      expect(result).toBe(false);

      fetchSpy.mockRestore();
    });
  });

  describe('onConnectivityChanged', () => {
    it('deve disparar callback no evento online', async () => {
      // onConnectivityChanged registers window.addEventListener('online', ...)
      // We need to capture the registered handler and call it manually
      
      const addEventListenerSpy = vi.spyOn(window, 'addEventListener');
      const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');
      
      const callback = vi.fn();
      onConnectivityChanged(callback);
      
      // Verify listeners were registered
      expect(addEventListenerSpy).toHaveBeenCalledWith('online', expect.any(Function));
      expect(addEventListenerSpy).toHaveBeenCalledWith('offline', expect.any(Function));
      
      // Get the registered handler
      const onlineCalls = addEventListenerSpy.mock.calls.filter(
        (call: unknown[]) => call[0] === 'online',
      );
      expect(onlineCalls.length).toBeGreaterThanOrEqual(1);
      
      const onlineHandler = onlineCalls[onlineCalls.length - 1][1] as () => void;
      
      // Call the handler to simulate online event
      onlineHandler();
      expect(callback).toHaveBeenCalledWith(true);
      
      addEventListenerSpy.mockRestore();
      removeEventListenerSpy.mockRestore();
    });

    it('deve disparar callback no evento offline', async () => {
      const addEventListenerSpy = vi.spyOn(window, 'addEventListener');
      
      const callback = vi.fn();
      onConnectivityChanged(callback);
      
      const offlineCalls = addEventListenerSpy.mock.calls.filter(
        (call: unknown[]) => call[0] === 'offline',
      );
      expect(offlineCalls.length).toBeGreaterThanOrEqual(1);
      
      const offlineHandler = offlineCalls[offlineCalls.length - 1][1] as () => void;
      offlineHandler();
      expect(callback).toHaveBeenCalledWith(false);
      
      addEventListenerSpy.mockRestore();
    });

    it('deve retornar função de unsubscribe', async () => {
      const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');
      
      const callback = vi.fn();
      const unsubscribe = onConnectivityChanged(callback);
      
      // Call unsubscribe
      unsubscribe();
      
      expect(removeEventListenerSpy).toHaveBeenCalledWith('online', expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith('offline', expect.any(Function));
      
      removeEventListenerSpy.mockRestore();
    });
  });

  describe('getLastKnownConnectivity', () => {
    it('deve retornar null quando não há estado salvo', async () => {
      const result = await getLastKnownConnectivity();
      expect(result).toBeNull();
    });

    it('deve retornar estado salvo após checkConnectivity online', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(null, { status: 200 }),
      );

      await checkConnectivity();
      
      const result = await getLastKnownConnectivity();
      expect(result).not.toBeNull();
      expect(result!.isOnline).toBe(true);
      expect(result!.lastCheck).toBeTruthy();

      fetchSpy.mockRestore();
    });

    it('deve retornar estado salvo após checkConnectivity offline', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(
        new Error('Failed'),
      );

      await checkConnectivity();
      
      const result = await getLastKnownConnectivity();
      expect(result).not.toBeNull();
      expect(result!.isOnline).toBe(false);
      expect(result!.lastCheck).toBeTruthy();

      fetchSpy.mockRestore();
    });
  });
});
