import { supabase } from './supabase';
import { cacheOfflineData } from './CacheEngine';

export async function preCacheAllData(farmId: string): Promise<void> {
  if (!farmId || !navigator.onLine) return;

  let cached = 0;
  const total = 9;

  const run = async (fn: () => Promise<void>) => {
    try { await fn(); cached++; } catch {}
  };

  await Promise.allSettled([
    run(async () => {
      const { data } = await supabase.from('lots').select('*, pastures(name, retiro_id), supplements(name, consumption_g_day)').eq('farm_id', farmId).order('name');
      await cacheOfflineData('lots', { data: Array.isArray(data) ? data : [data], cachedAt: Date.now() });
    }),
    run(async () => {
      const { data } = await supabase.from('retiros').select('*').eq('farm_id', farmId).order('name');
      await cacheOfflineData('retiros', { data: Array.isArray(data) ? data : [data], cachedAt: Date.now() });
    }),
    run(async () => {
      const { data } = await supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', farmId).order('name');
      await cacheOfflineData('pastures', { data: Array.isArray(data) ? data : [data], cachedAt: Date.now() });
    }),
    run(async () => {
      const { data } = await supabase.from('supplements').select('*').eq('farm_id', farmId).order('name');
      await cacheOfflineData('supplements', { data: Array.isArray(data) ? data : [data], cachedAt: Date.now() });
    }),
    run(async () => {
      const { data } = await supabase.from('farms').select('*').eq('id', farmId).single();
      await cacheOfflineData('farm', { data: data ? [data] : [], cachedAt: Date.now() });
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
  ]);

  console.log(`Pre-cache: ${cached}/${total} datasets sincronizados para offline (CacheEngine)`);
}
