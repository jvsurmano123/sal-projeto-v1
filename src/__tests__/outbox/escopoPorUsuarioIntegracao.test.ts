/**
 * Issue #15, integração: com os executores REAIS e o Supabase simulado, a fila
 * de A (peão) não sobe com a sessão de B (mesma fazenda) e nenhuma escrita
 * acontece enquanto B está logado. Quando A volta, o lançamento sobe uma vez.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { resetIdbStore } from '../setup';
import { abastecimento, montarOutboxDeTeste, simularSupabase } from './outboxDeTeste';

beforeEach(() => resetIdbStore());

describe('fila de A + login de B na mesma fazenda', () => {
  it('nenhum registro é criado com a sessão de B; A envia o que é dele', async () => {
    const escritas = simularSupabase();
    let quem: { usuarioId: string; farmId: string } | null = null;
    const { outbox } = montarOutboxDeTeste({ identidade: () => quem });

    // A lança sem sinal (sem identidade ativa, nada sobe)
    await outbox.enfileirar('abastecimento', abastecimento('lote-1', 50), { usuarioId: 'peao-A', farmId: 'farm-1' });
    await outbox.processarAgora();
    expect(escritas).toHaveLength(0);

    // B entra na MESMA fazenda
    quem = { usuarioId: 'peao-B', farmId: 'farm-1' };
    outbox.definirIdentidade(() => quem);
    await outbox.processarAgora();
    expect(escritas).toHaveLength(0);
    expect(await outbox.listarPendencias()).toEqual([]);
    expect((await outbox.contarPendencias()).total).toBe(0);

    // A volta: a fila dele sobe, uma vez só
    quem = { usuarioId: 'peao-A', farmId: 'farm-1' };
    outbox.definirIdentidade(() => quem);
    await outbox.processarAgora();
    expect(escritas.filter((e) => e.alvo === 'distributions')).toHaveLength(1);
    expect((await outbox.contarPendencias()).total).toBe(0);
  });
});
