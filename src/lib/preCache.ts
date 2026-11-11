import { supabase } from './supabase';
import { cacheOfflineData } from './CacheEngine';
import { preCacheBirthBreakdowns } from '@/features/herd/services/birthService';

export async function preCacheAllData(farmId: string, contextKey?: string): Promise<void> {
  if (!farmId || !navigator.onLine) return;

  let cached = 0;
  const total = 15;

  const run = async (fn: () => Promise<void>) => {
    try { await fn(); cached++; } catch {}
  };

  await Promise.allSettled([
    run(async () => {
      const { data } = await supabase.from('lots').select('*, pastures(name, retiro_id), supplements(name, consumption_g_day)').eq('farm_id', farmId).order('name');
      const arr = Array.isArray(data) ? data : [data];
      await cacheOfflineData('lots', arr);
      if (contextKey) {
        await cacheOfflineData(`lots_${farmId}_${contextKey}`, { data: arr, cachedAt: Date.now() });
      }
    }),
    run(async () => {
      const { data } = await supabase.from('retiros').select('*').eq('farm_id', farmId).order('name');
      const arr = Array.isArray(data) ? data : [data];
      await cacheOfflineData('retiros', arr);
      await cacheOfflineData(`retiros_${farmId}`, { data: arr, cachedAt: Date.now() });
    }),
    run(async () => {
      const { data } = await supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', farmId).order('name');
      const arr = Array.isArray(data) ? data : [data];
      await cacheOfflineData('pastures', arr);
      if (contextKey) {
        await cacheOfflineData(`pastures_${farmId}_${contextKey}`, { data: arr, cachedAt: Date.now() });
      }
    }),
    run(async () => {
      const { data } = await supabase.from('supplements').select('*').eq('farm_id', farmId).order('name');
      const arr = Array.isArray(data) ? data : [data];
      await cacheOfflineData('supplements', arr);
      await cacheOfflineData(`supplements_${farmId}`, { data: arr, cachedAt: Date.now() });
    }),
    run(async () => {
      const { data } = await supabase.from('farms').select('*').eq('id', farmId).single();
      await cacheOfflineData('farm', data || {});
    }),
    run(async () => {
      const { data } = await supabase.from('profiles').select('*').eq('farm_id', farmId);
      await cacheOfflineData('team', { data: Array.isArray(data) ? data : [data], cachedAt: Date.now() });
    }),
    run(async () => {
      const { data } = await supabase.from('distributions').select('*').order('delivery_date', { ascending: false });
      await cacheOfflineData('reports_distributions', { data: Array.isArray(data) ? data : [data], cachedAt: Date.now() });
    }),
    run(async () => {
      const { data } = await supabase.from('transferencias').select('*').eq('farm_id', farmId).eq('status', 'concluida');
      await cacheOfflineData('reports_transfers', { data: Array.isArray(data) ? data : [data], cachedAt: Date.now() });
    }),
    run(async () => {
      const { data } = await supabase.rpc('listar_mortes', { p_farm_id: farmId });
      await cacheOfflineData('mortes_' + farmId, { data: Array.isArray(data) ? data : [data], cachedAt: Date.now() });
    }),
    // ─── Dashboard: distributions com filtro de último ano ───
    run(async () => {
      const currentYear = new Date().getFullYear();
      const { data } = await supabase.from('distributions')
        .select('id, lot_id, amount_delivered_kg, delivery_date')
        .gte('delivery_date', `${currentYear - 1}-01-01`);
      await cacheOfflineData('distributions_dashboard', {
        data: Array.isArray(data) ? data : [data],
        cachedAt: Date.now(),
      });
    }),
    // ─── Dashboard: transferencias com filtro de último ano ──
    run(async () => {
      const currentYear = new Date().getFullYear();
      const { data } = await supabase.from('transferencias')
        .select('pasture_origem_id, quantidade_total, destinos, created_at')
        .eq('farm_id', farmId)
        .gte('created_at', `${currentYear - 1}-01-01`);
      await cacheOfflineData('transferencias_dashboard', {
        data: Array.isArray(data) ? data : [data],
        cachedAt: Date.now(),
      });
    }),
    // ─── Cache composto do dashboard (todos os datasets) ─────
    run(async () => {
      const currentYear = new Date().getFullYear();

      // 1. Retiros (precisamos dos IDs para pastures)
      const { data: retiros } = await supabase.from('retiros').select('id, name').eq('farm_id', farmId);
      const retiroIds = (retiros || []).map((r: any) => r.id);

      // 2. Lots, supplements, pastures, transferencias em paralelo
      const [lotRes, suppRes, pastRes, transRes] = await Promise.all([
        supabase.from('lots').select('id, animal_count, pasture_id, supplement_id, created_at, arquivado_em, animais_ao_arquivar').eq('farm_id', farmId),
        supabase.from('supplements').select('id, consumption_g_day').eq('farm_id', farmId),
        retiroIds.length > 0
          ? supabase.from('pastures').select('id, name, retiro_id').in('retiro_id', retiroIds)
          : Promise.resolve({ data: [] }),
        supabase.from('transferencias')
          .select('pasture_origem_id, quantidade_total, destinos, created_at')
          .eq('farm_id', farmId)
          .gte('created_at', `${currentYear - 1}-01-01`),
      ]);

      const lotes = lotRes.data || [];
      const lotIds = lotes.map((l: any) => l.id);

      // 3. Distributions (precisa dos lotIds)
      let distributions: any[] = [];
      if (lotIds.length > 0) {
        const { data } = await supabase.from('distributions')
          .select('id, lot_id, amount_delivered_kg, delivery_date')
          .in('lot_id', lotIds)
          .gte('delivery_date', `${currentYear - 1}-01-01`);
        distributions = data || [];
      }

      await cacheOfflineData('dashboard', {
        retiros: retiros || [],
        lots: lotes,
        supplements: suppRes.data || [],
        pastures: pastRes.data || [],
        transferencias: transRes.data || [],
        distributions,
        cachedAt: Date.now(),
      }, { contextKey: farmId });
    }),
    // ─── Births ──────────────────────────────
    run(async () => {
      const { data } = await supabase.from('births').select('*').eq('farm_id', farmId).order('birth_date', { ascending: false });
      await cacheOfflineData('births', Array.isArray(data) ? data : [data]);
    }),
    // ─── Breeds ──────────────────────────────
    run(async () => {
      const { data } = await supabase.from('breeds').select('*').eq('farm_id', farmId).order('name');
      const arr = Array.isArray(data) ? data : [data];
      await cacheOfflineData('breeds', arr);
      await cacheOfflineData(`breeds_${farmId}`, { data: arr, cachedAt: Date.now() });
    }),
    // ─── Nascimentos por raça + sexo (por lote) ──
    run(async () => {
      await preCacheBirthBreakdowns(farmId);
    }),
  ]);

  console.log(`Pre-cache: ${cached}/${total} datasets sincronizados para offline (CacheEngine)`);
}
