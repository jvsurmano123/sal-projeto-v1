import { vi } from 'vitest';
import '@testing-library/jest-dom';

// Mock idb-keyval
const store = new Map<string, any>();
const idbStore = store;

vi.mock('idb-keyval', () => ({
  get: vi.fn((key: string) => {
    const val = idbStore.get(key);
    return Promise.resolve(val !== undefined ? val : null);
  }),
  set: vi.fn((key: string, value: any) => {
    idbStore.set(key, value);
    return Promise.resolve();
  }),
  update: vi.fn((key: string, updater: (val: any) => any) => {
    const current = idbStore.get(key);
    const updated = updater(current);
    idbStore.set(key, updated);
    return Promise.resolve();
  }),
  del: vi.fn((key: string) => {
    idbStore.delete(key);
    return Promise.resolve();
  }),
  keys: vi.fn(() => {
    const keys = Array.from(idbStore.keys());
    return Promise.resolve(keys);
  }),
  clear: vi.fn(() => {
    idbStore.clear();
    return Promise.resolve();
  }),
}));

// Mock crypto.randomUUID — preserve other crypto APIs (React 19 needs getRandomValues)
const origCrypto = (globalThis as any).crypto;
vi.stubGlobal('crypto', {
  ...(origCrypto || {}),
  randomUUID: vi.fn(() => 'test-uuid-' + Math.random().toString(36).slice(2, 9)),
});

// Mock window events — don't replace entirely, augment
const eventListeners = new Map<string, EventListener[]>();
vi.stubGlobal('addEventListener', vi.fn((event: string, handler: EventListener) => {
  if (!eventListeners.has(event)) eventListeners.set(event, []);
  eventListeners.get(event)!.push(handler);
}));
vi.stubGlobal('removeEventListener', vi.fn());
vi.stubGlobal('dispatchEvent', vi.fn());

// Patch navigator onLine and serviceWorker without replacing entire object
// React 19 needs navigator.userAgent, platform, etc.
const nav = navigator as any;
Object.defineProperty(nav, 'onLine', {
  get: () => true,
  configurable: true,
});
Object.defineProperty(nav, 'serviceWorker', {
  get: () => undefined,
  configurable: true,
});

// Mock Supabase
vi.mock('@/lib/supabase', () => {
  const mockSupabase = {
    auth: {
      getSession: vi.fn(),
      signOut: vi.fn(),
    },
    from: vi.fn(),
    rpc: vi.fn(),
    channel: vi.fn(),
  };
  return { supabase: mockSupabase };
});

import { supabase } from '@/lib/supabase';
const mockSupabase = supabase as any;

// Helper to reset the IDB store between tests
export function resetIdbStore() {
  store.clear();
  vi.clearAllMocks();
  mockSupabase.auth.getSession.mockResolvedValue({
    data: { session: { user: { id: 'test-user-id' } } },
  });
  mockSupabase.from.mockReturnValue({
    insert: vi.fn().mockResolvedValue({ error: null }),
    select: vi.fn().mockReturnValue({
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
      eq: vi.fn().mockResolvedValue({ data: [], error: null }),
    }),
    update: vi.fn().mockResolvedValue({ error: null }),
    delete: vi.fn().mockResolvedValue({ error: null }),
  });
}

export { store, mockSupabase };
