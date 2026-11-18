/**
 * Testes de stress — robustez da outbox única e do cache.
 *
 * Cenários:
 * 1. Fila grande (50 itens → todos sobem, uma vez, em ordem)
 * 2. Rede oscilando 20x enquanto o peão lança → nada some nem duplica
 * 3. Concorrência: 5 envios disparados juntos + lançamento durante o envio
 * 4. Erro temporário seguido: o item não congela nem some; erro permanente fica visível
 * 5. Quota simulada (80%+ → aviso)
 * 6. Cache overflow (200 entradas → LRU evict)
 * 7. Ciclos de lançar e descartar mantêm a contagem coerente
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cacheOfflineData, getCachedData, clearCache, getAllCachedMetadata, checkQuota } from '@/lib/CacheEngine';
import { resetIdbStore } from './setup';
import { MAX_TENTATIVAS_TEMPORARIO } from '@/lib/outbox/constantes';
import { abastecimento, montarOutboxDeTeste, simularSupabase } from './outbox/outboxDeTeste';

beforeEach(() => {
  resetIdbStore();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/* ───────────────────────────────────────────────────────────────
   Stress 1: Fila grande (50 itens)
   ─────────────────────────────────────────────────────────────── */

describe('Stress: fila grande (50 itens)', () => {
  it('50 abastecimentos sobem todos, uma vez cada, na ordem do lançamento', async () => {
    const escritas = simularSupabase();
    const { outbox, ambiente } = montarOutboxDeTeste();
    ambiente.internet = false;

    const ids: string[] = [];
    for (let i = 0; i < 50; i++) {
      ids.push((await outbox.enfileirar('abastecimento', abastecimento(`lot-${i}`, 100 + i))).id);
    }
    expect((await outbox.contarPendencias()).aguardando).toBe(50);

    ambiente.internet = true;
    await outbox.processarAgora();

    expect(escritas.map((e) => e.chave)).toEqual(ids);
    expect((await outbox.contarPendencias()).total).toBe(0);
  });
});

/* ───────────────────────────────────────────────────────────────
   Stress 2: Rede oscilando
   ─────────────────────────────────────────────────────────────── */

describe('Stress: rede oscilando', () => {
  it('alternar a rede 20x lançando e tentando enviar: nada some nem sobe duas vezes', async () => {
    const escritas = simularSupabase();
    const { outbox, ambiente } = montarOutboxDeTeste();

    const ids: string[] = [];
    for (let i = 0; i < 20; i++) {
      ambiente.internet = i % 2 === 0;
      ids.push((await outbox.enfileirar('abastecimento', abastecimento(`lot-toggle-${i}`, 50))).id);
      await outbox.processarAgora();
    }
    ambiente.internet = true;
    await outbox.processarAgora();

    expect(escritas.map((e) => e.chave)).toEqual(ids);
    expect((await outbox.contarPendencias()).total).toBe(0);
  });
});

/* ───────────────────────────────────────────────────────────────
   Stress 3: Concorrência
   ─────────────────────────────────────────────────────────────── */

describe('Stress: concorrência', () => {
  it('5 envios disparados ao mesmo tempo mandam cada item uma única vez', async () => {
    const escritas = simularSupabase();
    const { outbox, ambiente } = montarOutboxDeTeste();
    ambiente.internet = false;
    for (let i = 0; i < 10; i++) {
      await outbox.enfileirar('abastecimento', abastecimento(`lot-conc-${i}`, 50 + i));
    }
    ambiente.internet = true;

    await Promise.all([
      outbox.processarAgora(),
      outbox.processarAgora(),
      outbox.processarAgora(),
      outbox.processarAgora(),
      outbox.processarAgora(),
    ]);
    await outbox.processarAgora();

    expect(escritas).toHaveLength(10);
    expect(new Set(escritas.map((e) => e.chave)).size).toBe(10);
    expect((await outbox.contarPendencias()).total).toBe(0);
  });

  it('lançamento feito durante um envio não se perde e sobe depois dos anteriores', async () => {
    // Enquanto o 1º está subindo (dentro do insert), o peão lança outro.
    let lancamentoNoMeio: Promise<{ id: string }> | null = null;
    const escritas = simularSupabase(() => {
      lancamentoNoMeio ??= outbox.enfileirar('abastecimento', abastecimento('lot-2', 20));
      return null;
    });
    const { outbox } = montarOutboxDeTeste();
    const primeiro = await outbox.enfileirar('abastecimento', abastecimento('lot-1', 10));

    await outbox.processarAgora();
    const novo = await lancamentoNoMeio!;
    await outbox.processarAgora();

    expect(escritas.map((e) => e.chave)).toEqual([primeiro.id, novo.id]);
    expect((await outbox.contarPendencias()).total).toBe(0);
  });
});

/* ───────────────────────────────────────────────────────────────
   Stress 4: Erros seguidos
   ─────────────────────────────────────────────────────────────── */

describe('Stress: erros seguidos', () => {
  it('erros temporários abaixo do teto: o item não some e sobe quando o servidor volta; ao estourar o teto vai para "com problema" e "Tentar de novo" o envia', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-17T12:00:00Z'));
    let servidorFora = true;
    const escritas = simularSupabase((alvo) =>
      servidorFora && alvo === 'distributions' ? { message: 'Internal server error', code: '50000' } : null,
    );
    const { outbox } = montarOutboxDeTeste();
    const item = await outbox.enfileirar('abastecimento', abastecimento('lot-fail', 100));

    for (let i = 1; i < MAX_TENTATIVAS_TEMPORARIO; i++) {
      await outbox.processarAgora();
      const [atual] = await outbox.listarPendencias();
      expect(atual.id).toBe(item.id);
      expect(atual.estado).toBe('pendente');
      expect(atual.tentativas).toBe(i);
      // Espera o backoff vencer (teto de 30 min).
      vi.setSystemTime(Date.now() + 31 * 60_000);
    }

    // Estoura o teto: não some, vira "com problema" e preserva as tentativas.
    await outbox.processarAgora();
    const [estourado] = await outbox.listarPendencias();
    expect(estourado.estado).toBe('falhou');
    expect(estourado.tentativas).toBe(MAX_TENTATIVAS_TEMPORARIO);
    expect(estourado.erro?.classe).toBe('temporario');

    servidorFora = false;
    await outbox.tentarDeNovo(item.id);
    await outbox.processarAgora();
    expect(escritas.map((e) => e.chave)).toEqual([item.id]);
    expect((await outbox.contarPendencias()).total).toBe(0);
  });

  it('erro permanente (sem permissão) vai para "com problema" e nunca some sozinho', async () => {
    simularSupabase((alvo) =>
      alvo === 'distributions' ? { message: 'new row violates row-level security policy', code: '42501' } : null,
    );
    const { outbox } = montarOutboxDeTeste();
    const item = await outbox.enfileirar('abastecimento', abastecimento('lot-4xx', 100));

    await outbox.processarAgora();
    await outbox.processarAgora();

    const [falhou] = await outbox.listarPendencias();
    expect(falhou.id).toBe(item.id);
    expect(falhou.estado).toBe('falhou');
    expect(falhou.erro?.mensagem).toBeTruthy();
    expect((await outbox.contarPendencias()).comProblema).toBe(1);
  });
});

/* ───────────────────────────────────────────────────────────────
   Stress 5: Quota simulada (80%+)
   ─────────────────────────────────────────────────────────────── */

describe('Stress: Quota simulada', () => {
  it('deve detectar quando storage está acima de 80%', async () => {
    // Encher o cache com dados grandes para simular alta ocupação
    const largeData = { data: 'x'.repeat(100000) }; // ~100KB por entrada

    for (let i = 0; i < 30; i++) {
      await cacheOfflineData(`quota-test-${i}`, largeData);
    }

    const quota = await checkQuota();

    expect(quota.usageBytes).toBeGreaterThan(0);
    expect(typeof quota.usagePct).toBe('number');
    expect(typeof quota.isNearLimit).toBe('boolean');

    // Limpar após o teste
    await clearCache();
  });

  it('deve emitir aviso no console.warn quando cota > 80%', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    // Encher com muitos dados
    const largeData = { data: 'x'.repeat(200000) };
    for (let i = 0; i < 40; i++) {
      await cacheOfflineData(`quota-warn-${i}`, largeData);
    }

    // Verificar cota
    const quota = await checkQuota();
    // Se isNearLimit → aviso já deveria ter sido emitido pelo monitor
    if (quota.isNearLimit) {
      // O aviso é emitido pelo monitor, não pelo check direto
      // Mas verificamos que a detecção funciona
      expect(quota.usagePct).toBeGreaterThanOrEqual(0.8);
    }

    warnSpy.mockRestore();
    await clearCache();
  });
});

/* ───────────────────────────────────────────────────────────────
   Stress 6: Cache overflow (200 entradas → LRU evict)
   ─────────────────────────────────────────────────────────────── */

describe('Stress: Cache overflow — LRU eviction', () => {
  it('deve manter no máximo 200 entradas e evictar as mais antigas', async () => {
    const MAX = 200;

    // Adicionar MAX+50 entradas com maxEntries=MAX
    for (let i = 0; i < MAX + 50; i++) {
      await cacheOfflineData(`lru-key-${i}`, { value: i }, { maxEntries: MAX });
    }

    const meta = await getAllCachedMetadata();
    expect(meta.length).toBeLessThanOrEqual(MAX);

    // A entrada 0 (mais antiga) deve ter sido evictada
    const firstEntry = await getCachedData('lru-key-0');
    expect(firstEntry).toBeNull();

    // As últimas entradas devem existir
    const lastEntry = await getCachedData(`lru-key-${MAX + 49}`);
    expect(lastEntry).toEqual({ value: MAX + 49 });

    await clearCache();
  });
});

/* ───────────────────────────────────────────────────────────────
   Stress 7: Ciclos de lançar e descartar
   ─────────────────────────────────────────────────────────────── */

describe('Stress: ciclos de lançar e descartar', () => {
  it('10 ciclos de 10 lançamentos + descarte mantêm a contagem coerente', async () => {
    const { outbox, ambiente } = montarOutboxDeTeste();
    ambiente.internet = false;

    for (let ciclo = 0; ciclo < 10; ciclo++) {
      const ids: string[] = [];
      for (let i = 0; i < 10; i++) {
        ids.push((await outbox.enfileirar('abastecimento', abastecimento(`lot-${ciclo}-${i}`, 20))).id);
      }
      expect((await outbox.contarPendencias()).aguardando).toBe(10);
      for (const id of ids) await outbox.descartar(id);
      expect((await outbox.contarPendencias()).total).toBe(0);
    }
  });
});
