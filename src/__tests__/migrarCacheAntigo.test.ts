/**
 * Migração do cache antigo (CacheEngine) para o banco local: o peão que já
 * está no campo quando o app atualiza não pode ficar sem dados.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { resetIdbStore, store } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A, CAPATAZ_A } from './helpers/bancoLocalDeTeste';
import { cacheOfflineData } from '@/lib/CacheEngine';
import { bancoLocal, escopoDe, gravarPacote, lerMeta, lerTabela } from '@/lib/bancoLocal';
import { chaveMigracaoCacheAntigo, migrarCacheAntigo } from '@/lib/migrarCacheAntigo';

const F = FAZENDA_A;
const U = ADMIN_A;
const alvo = { farmId: F, userId: U };
const escopo = escopoDe(F, U);
const CAMPO = `campo_${F}_${U}`;

const DIA = 24 * 60 * 60 * 1000;
const T_CAMPO = new Date('2026-11-10T09:00:00Z').getTime();
const T_TELAS = new Date('2026-11-12T15:00:00Z').getTime();
const AGORA = new Date('2026-11-17T07:00:00Z').getTime();

const perfilAdmin = { id: U, farm_id: F, role: 'admin', full_name: 'Zé Admin', created_at: '2026-01-01T00:00:00Z' };

/** Cache como o app antigo deixava: Modo Campo há 7 dias, outras telas há 5. */
async function popularCacheAntigo(opcoes: { lotesCampo?: unknown[] } = {}) {
  vi.setSystemTime(T_CAMPO);
  await cacheOfflineData('farm', { id: F, name: 'Fazenda A', owner_id: U, bag_weight_kg: 30, vehicle_capacity_kg: 1000, created_at: 'x' }, { contextKey: CAMPO });
  await cacheOfflineData('retiros', [{ id: 'r1', farm_id: F, name: 'Sede' }], { contextKey: CAMPO });
  await cacheOfflineData(
    'pastures',
    [{ id: 'p1', retiro_id: 'r1', name: 'Pasto 1', capacity: 10, retiros: { id: 'r1', farm_id: F, name: 'Sede' } }],
    { contextKey: CAMPO },
  );
  await cacheOfflineData('supplements', [{ id: 's1', farm_id: F, name: 'Sal' }], { contextKey: CAMPO });
  await cacheOfflineData(
    'lots',
    opcoes.lotesCampo ?? [{ id: 'l1', farm_id: F, name: 'Lote 1', pasture_id: 'p1', animal_count: 30, arquivado_em: null }],
    { contextKey: CAMPO },
  );

  vi.setSystemTime(T_TELAS);
  await cacheOfflineData(`profile_${U}`, perfilAdmin);
  await cacheOfflineData(`breeds_${F}`, { data: [{ id: 'b1', farm_id: F, name: 'Nelore' }], cachedAt: T_TELAS });
  await cacheOfflineData(`births_${F}`, {
    data: [{ id: 'n1', farm_id: F, lot_id: 'l1', birth_date: '2026-11-01', quantity: 1 }],
    cachedAt: T_TELAS,
  });
  await cacheOfflineData(`mortes_${F}`, {
    data: [
      { id: 'm1', farm_id: F, lot_id: 'l1', quantity: 1, death_date: '2026-11-02', lots: { name: 'Lote 1' } },
      { id: 'm-outra', farm_id: 'fazenda-x', lot_id: 'lx', quantity: 1, death_date: '2026-11-02' },
    ],
    cachedAt: T_TELAS,
  });
  vi.setSystemTime(AGORA);
}

beforeEach(() => {
  resetIdbStore();
  usarBancoLocalDeTeste();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(AGORA);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('migrarCacheAntigo', () => {
  it('cache do Modo Campo e de outras telas vira pacote com a idade ANTIGA', async () => {
    await popularCacheAntigo();

    expect(await migrarCacheAntigo(alvo)).toBe('migrado');

    const meta = await lerMeta(escopo);
    expect(meta?.origem).toBe('cache-antigo');
    expect(meta?.ultimoPacoteEm).toBe(T_CAMPO); // o mais antigo dos conjuntos usados
    expect(meta?.perfil).toMatchObject({ id: U, role: 'admin', full_name: 'Zé Admin', retiro_ids: [] });

    expect((await lerTabela('farms', escopo)).map((f) => f.id)).toEqual([F]);
    expect((await lerTabela('retiros', escopo)).map((r) => r.id)).toEqual(['r1']);
    expect((await lerTabela('lots', escopo)).map((l) => l.id)).toEqual(['l1']);
    expect((await lerTabela('supplements', escopo)).map((s) => s.id)).toEqual(['s1']);
    expect((await lerTabela('breeds', escopo)).map((b) => b.id)).toEqual(['b1']);
    const pastos = await lerTabela('pastures', escopo);
    expect(pastos.map((p) => p.id)).toEqual(['p1']);
    expect(pastos[0]).not.toHaveProperty('retiros'); // join embutido removido
    const nascimentos = await lerTabela('nascimentos', escopo);
    expect(nascimentos.map((n) => n.id)).toEqual(['n1']);
    expect(nascimentos[0].details).toEqual([]);
    // Morte de outra fazenda descartada; join `lots` removido.
    const mortes = await lerTabela('mortes', escopo);
    expect(mortes.map((m) => m.id)).toEqual(['m1']);
    expect(mortes[0]).not.toHaveProperty('lots');
    // O próprio usuário está na equipe.
    expect((await lerTabela('profiles', escopo)).map((p) => p.id)).toContain(U);
    // Conjuntos que não existiam ficam vazios.
    expect(await lerTabela('distribuicoes', escopo)).toEqual([]);
    expect(await lerTabela('transferencias', escopo)).toEqual([]);
  });

  it('a idade fica a das outras telas quando só elas existem', async () => {
    vi.setSystemTime(T_TELAS);
    await cacheOfflineData(`profile_${U}`, perfilAdmin);
    await cacheOfflineData(`lots_${F}_admin`, { data: [{ id: 'l9', farm_id: F, name: 'L9', pastures: { name: 'P' } }], cachedAt: T_TELAS });
    vi.setSystemTime(AGORA);

    expect(await migrarCacheAntigo(alvo)).toBe('migrado');
    expect((await lerMeta(escopo))?.ultimoPacoteEm).toBe(T_TELAS);
    const lotes = await lerTabela('lots', escopo);
    expect(lotes.map((l) => l.id)).toEqual(['l9']);
    expect(lotes[0]).not.toHaveProperty('pastures');
  });

  it('não roda duas vezes', async () => {
    await popularCacheAntigo();
    expect(await migrarCacheAntigo(alvo)).toBe('migrado');
    expect(await bancoLocal().kv.get(chaveMigracaoCacheAntigo(escopo))).toBeDefined();

    // Mesmo se o meta sumir (ex.: escopo apagado), a marca impede repetir.
    await bancoLocal().meta.delete(escopo);
    expect(await migrarCacheAntigo(alvo)).toBe('ja-migrado');
    expect(await lerMeta(escopo)).toBeUndefined();
  });

  it('não sobrescreve pacote que já existe', async () => {
    await gravarPacote(criarPacoteFalso(alvo), alvo);
    const metaAntes = await lerMeta(escopo);
    await popularCacheAntigo();

    expect(await migrarCacheAntigo(alvo)).toBe('ja-tinha-pacote');
    expect(await lerMeta(escopo)).toEqual(metaAntes);
    expect((await lerTabela('lots', escopo)).map((l) => l.id).sort()).toEqual(
      [`${F}:lote-1`, `${F}:lote-2`, `${F}:lote-3`],
    );
  });

  it('linhas inválidas ([null], sem id) são descartadas sem quebrar a migração', async () => {
    await popularCacheAntigo({ lotesCampo: [null, { name: 'sem id' }, 'lixo', { id: 'l1', farm_id: F, name: 'Lote 1' }] });
    await cacheOfflineData(`births_${F}`, { data: [null], cachedAt: T_TELAS });
    await cacheOfflineData(`breeds_${F}`, [null]); // formato errado também é ignorado

    expect(await migrarCacheAntigo(alvo)).toBe('migrado');
    expect((await lerTabela('lots', escopo)).map((l) => l.id)).toEqual(['l1']);
    expect(await lerTabela('nascimentos', escopo)).toEqual([]);
    expect(await lerTabela('breeds', escopo)).toEqual([]);
  });

  it('sem nada no cache: nada-a-migrar e não cria pacote', async () => {
    await cacheOfflineData(`profile_${U}`, perfilAdmin);
    expect(await migrarCacheAntigo(alvo)).toBe('nada-a-migrar');
    expect(await lerMeta(escopo)).toBeUndefined();
  });

  it('não apaga as chaves antigas do idb-keyval (filas de envio também vivem lá)', async () => {
    await popularCacheAntigo();
    store.set('offline_queue_mortes', [{ id: 'fila-1' }]);
    const chavesAntes = [...store.keys()].sort();

    await migrarCacheAntigo(alvo);

    expect([...store.keys()].sort()).toEqual(chavesAntes);
    expect(store.get('offline_queue_mortes')).toEqual([{ id: 'fila-1' }]);
  });

  it('capataz: não usa o cache por fazenda gravado por outro usuário (vazaria retiros)', async () => {
    const alvoCapataz = { farmId: F, userId: CAPATAZ_A };
    const escopoCapataz = escopoDe(F, CAPATAZ_A);
    vi.setSystemTime(T_TELAS);
    // `lots_<farm>` (MobileHome) e `lots_<farm>_admin` foram gravados por um admin.
    await cacheOfflineData(`lots_${F}`, { data: [{ id: 'l-admin', farm_id: F }], cachedAt: T_TELAS });
    await cacheOfflineData(`lots_${F}_admin`, { data: [{ id: 'l-admin', farm_id: F }], cachedAt: T_TELAS });
    // Cache do próprio capataz.
    await cacheOfflineData('lots', [{ id: 'l-capataz', farm_id: F }], { contextKey: `campo_${F}_${CAPATAZ_A}` });
    vi.setSystemTime(AGORA);

    const perfil = { id: CAPATAZ_A, farm_id: F, role: 'foreman' as const, full_name: 'Capataz', retiro_ids: ['r1'] };
    expect(await migrarCacheAntigo({ ...alvoCapataz, perfil })).toBe('migrado');
    expect((await lerTabela('lots', escopoCapataz)).map((l) => l.id)).toEqual(['l-capataz']);
    expect((await lerMeta(escopoCapataz))?.perfil.retiro_ids).toEqual(['r1']);
  });

  it('capataz sem cache próprio: não pega os lotes do admin', async () => {
    vi.setSystemTime(T_TELAS);
    await cacheOfflineData(`lots_${F}`, { data: [{ id: 'l-admin', farm_id: F }], cachedAt: T_TELAS });
    await cacheOfflineData(`breeds_${F}`, { data: [{ id: 'b1', farm_id: F, name: 'Nelore' }], cachedAt: T_TELAS });
    vi.setSystemTime(AGORA);
    const perfil = { id: CAPATAZ_A, farm_id: F, role: 'foreman' as const, full_name: 'Capataz', retiro_ids: [] };

    expect(await migrarCacheAntigo({ farmId: F, userId: CAPATAZ_A, perfil })).toBe('migrado');
    expect(await lerTabela('lots', escopoDe(F, CAPATAZ_A))).toEqual([]);
    expect(await lerTabela('lots', escopo)).toEqual([]); // nada caiu no escopo do admin
  });

  it('perfil em cache de outra fazenda é ignorado (sem perfil não migra, nem marca)', async () => {
    await cacheOfflineData(`profile_${U}`, { ...perfilAdmin, farm_id: 'outra' });
    await cacheOfflineData('lots', [{ id: 'l1', farm_id: F }], { contextKey: CAMPO });

    expect(await migrarCacheAntigo(alvo)).toBe('nada-a-migrar');
    expect(await bancoLocal().kv.get(chaveMigracaoCacheAntigo(escopo))).toBeUndefined();
    // Com o perfil vindo do chamador, migra.
    const perfil = { id: U, farm_id: F, role: 'admin' as const, full_name: 'Zé', retiro_ids: [] };
    expect(await migrarCacheAntigo({ ...alvo, perfil })).toBe('migrado');
  });

  it('dado do cache antigo com mais de 24 h continua sendo migrado (sem TTL)', async () => {
    await popularCacheAntigo();
    vi.setSystemTime(AGORA + 30 * DIA);
    expect(await migrarCacheAntigo(alvo)).toBe('migrado');
    expect((await lerTabela('lots', escopo)).length).toBe(1);
  });
});
