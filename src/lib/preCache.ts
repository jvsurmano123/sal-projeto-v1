import { supabase } from '../lib/supabase';
import { set } from 'idb-keyval';

async function cacheData(key: string, data: any): Promise<void> {
  if (!data) return;
  try {
    await set(key, { data: Array.isArray(data) ? data : [data], cachedAt: Date.now(), version: 1 });
  } catch {}
}

export async function preCacheAllData(farmId: string): Promise<void> {
  if (!farmId || !navigator.onLine) return;

  const results = await Promise.allSettled([
    (async () => {
      const { data } = await supabase.from('lots').select('*, pastures(name, retiro_id), supplements(name, consumption_g_day)').eq('farm_id', farmId).order('name');
      await cacheData('offline_data_lots_main', data);
    })(),
    (async () => {
      const { data } = await supabase.from('retiros').select('*').eq('farm_id', farmId).order('name');
      await cacheData('offline_data_retiros_main', data);
    })(),
    (async () => {
      const { data } = await supabase.from('pastures').select('*, retiros!inner(*)').eq('retiros.farm_id', farmId).order('name');
      await cacheData('offline_data_pastures_main', data);
    })(),
    (async () => {
      const { data } = await supabase.from('supplements').select('*').eq('farm_id', farmId).order('name');
      await cacheData('offline_data_supplements_main', data);
    })(),
    (async () => {
      const { data } = await supabase.from('farms').select('*').eq('id', farmId).single();
      await cacheData('offline_data_farms', data);
    })(),
    (async () => {
      const { data } = await supabase.from('profiles').select('*').eq('farm_id', farmId);
      await cacheData('offline_data_team_main', data);
    })(),
    (async () => {
      const { data } = await supabase.from('distributions').select('*').order('delivery_date', { ascending: false });
      await cacheData('offline_data_reports_distributions', data);
    })(),
    (async () => {
      const { data } = await supabase.from('transferencias').select('*').eq('farm_id', farmId).eq('status', 'concluida');
      await cacheData('offline_data_reports_transfers', data);
    })(),
    (async () => {
      const { data } = await supabase.rpc('listar_mortes', { p_farm_id: farmId });
      await cacheData('offline_data_mortes_' + farmId, data);
    })(),
  ]);

  const cached = results.filter(r => r.status === 'fulfilled').length;
  console.log(`Pre-cache: ${cached}/${results.length} datasets sincronizados para offline`);
}
