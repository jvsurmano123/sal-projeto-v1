/**
 * Laço do ping: `garantirSessaoPronta` disparava `app:sessao-pronta` a cada
 * sucesso, a outbox escuta esse evento e chama `processarAgora()`, que chama
 * `garantirSessaoPronta` de novo -> ciclo infinito (~23 pings/s em /auth/v1/health).
 *
 * O evento agora só sai quando a sessão REALMENTE ficou pronta (de "não pronta"
 * para "pronta") ou foi renovada. Estes testes contam as chamadas.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { resetIdbStore, mockSupabase } from './setup';

vi.mock('@/lib/rede', () => ({ temInternetDeVerdade: vi.fn() }));

import { temInternetDeVerdade } from '@/lib/rede';
import { garantirSessaoPronta, EVENTO_SESSAO_PRONTA, reiniciarEstadoDaSessaoPronta } from '@/lib/sessaoPronta';
import { ligarOutbox } from '@/lib/outbox/ligar';
import { processarAgora } from '@/lib/outbox';

const ping = temInternetDeVerdade as unknown as ReturnType<typeof vi.fn>;

function sessao(expiraEm = 3600): Session {
  return {
    access_token: 'a', refresh_token: 'r', expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + expiraEm, token_type: 'bearer',
    user: { id: 'u1', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01' },
  } as Session;
}

beforeEach(() => {
  resetIdbStore();
  reiniciarEstadoDaSessaoPronta();
  // cede o turno como uma rede de verdade (sem isso o laço travaria o teste)
  ping.mockImplementation(async () => { await new Promise((r) => setTimeout(r, 1)); return true; });
  mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao() }, error: null });
  mockSupabase.auth.refreshSession = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe('garantirSessaoPronta: evento só quando a sessão mudou', () => {
  it('chamadas seguidas com a sessão já pronta disparam o evento UMA vez', async () => {
    const eventos: Event[] = [];
    const ouvir = (e: Event) => eventos.push(e);
    window.addEventListener(EVENTO_SESSAO_PRONTA, ouvir);
    try {
      expect(await garantirSessaoPronta()).toBe(true);
      expect(await garantirSessaoPronta()).toBe(true);
      expect(await garantirSessaoPronta()).toBe(true);
      expect(eventos).toHaveLength(1);
    } finally {
      window.removeEventListener(EVENTO_SESSAO_PRONTA, ouvir);
    }
  });

  it('voltou a ficar pronta depois de falhar (sem internet): dispara de novo', async () => {
    const eventos: Event[] = [];
    const ouvir = (e: Event) => eventos.push(e);
    window.addEventListener(EVENTO_SESSAO_PRONTA, ouvir);
    try {
      await garantirSessaoPronta();
      ping.mockImplementation(async () => false);
      expect(await garantirSessaoPronta()).toBe(false);
      ping.mockImplementation(async () => true);
      expect(await garantirSessaoPronta()).toBe(true);
      expect(eventos).toHaveLength(2);
    } finally {
      window.removeEventListener(EVENTO_SESSAO_PRONTA, ouvir);
    }
  });

  it('token renovado (refreshSession) dispara o evento mesmo já estando pronta', async () => {
    const eventos: Event[] = [];
    const ouvir = (e: Event) => eventos.push(e);
    window.addEventListener(EVENTO_SESSAO_PRONTA, ouvir);
    try {
      await garantirSessaoPronta();
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: sessao(10) }, error: null });
      mockSupabase.auth.refreshSession.mockResolvedValue({ data: { session: sessao(3600) }, error: null });
      expect(await garantirSessaoPronta()).toBe(true);
      expect(eventos).toHaveLength(2);
    } finally {
      window.removeEventListener(EVENTO_SESSAO_PRONTA, ouvir);
    }
  });
});

describe('outbox ligada + sessão pronta: sem laço de pings', () => {
  it('parado, o app faz no máximo alguns pings (antes: centenas por segundo)', async () => {
    const desligar = ligarOutbox();
    try {
      await processarAgora();
      ping.mockClear();
      await new Promise((r) => setTimeout(r, 400));
      expect(ping.mock.calls.length).toBeLessThanOrEqual(2);
    } finally {
      desligar();
    }
  });

  it('quando a sessão fica pronta de verdade, a fila é processada na hora', async () => {
    const desligar = ligarOutbox();
    try {
      // começa sem internet: a sessão não está pronta
      ping.mockImplementation(async () => false);
      await processarAgora();
      ping.mockImplementation(async () => { await new Promise((r) => setTimeout(r, 1)); return true; });
      ping.mockClear();
      expect(await garantirSessaoPronta()).toBe(true);
      await new Promise((r) => setTimeout(r, 100));
      // 1 chamada nossa + a passada da outbox provocada pelo evento
      expect(ping.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(ping.mock.calls.length).toBeLessThanOrEqual(4);
    } finally {
      desligar();
    }
  });
});
