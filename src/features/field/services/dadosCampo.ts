/**
 * Dados do Modo Campo: busca no Supabase e cache offline.
 *
 * - O cache é separado por fazenda E por usuário (`campo_<farm>_<user>`), para
 *   dois usuários no mesmo aparelho (ou um usuário de duas fazendas) nunca
 *   verem a rota um do outro.
 * - O cache não expira: no campo, dado de ontem é melhor que nenhum. Ele é
 *   substituído sempre que a busca na rede dá certo.
 * - Dataset que falhou na rede NÃO sobrescreve o cache.
 */
import { supabase } from '@/lib/supabase';
import {
  cacheOfflineData,
  getCachedData,
  getAllCachedMetadata,
  TTL_SEM_EXPIRACAO,
} from '@/lib/CacheEngine';
import type { Farm, Lot, Pasture, Profile, Retiro, Supplement } from '@/types';
import { lotesDaRotaDeCampo } from '../lib/rotaCampo';

export type PerfilCampo = Pick<Profile, 'id' | 'role' | 'farm_id' | 'retiro_ids'>;

export interface DadosCampo {
  farm: Farm | null;
  retiros: Retiro[];
  pastures: Pasture[];
  supplements: Supplement[];
  lots: Lot[];
}

type ChaveCampo = keyof DadosCampo;
const CHAVES: ChaveCampo[] = ['farm', 'retiros', 'pastures', 'supplements', 'lots'];

/** Contexto do cache do campo: fazenda + usuário. */
export function contextoCacheCampo(farmId: string, userId: string): string {
  return `campo_${farmId}_${userId}`;
}

function ordenarPorNome<T extends { name: string }>(lista: T[]): T[] {
  return [...lista].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
  );
}

export interface ResultadoBuscaCampo {
  dados: Partial<DadosCampo>;
  /** Datasets que não vieram (mensagem do erro por dataset). */
  erros: Partial<Record<ChaveCampo, string>>;
}

/**
 * Busca os dados da rota no servidor. Cada dataset que veio sem erro é
 * gravado no cache; os que falharam aparecem em `erros`.
 */
export async function buscarDadosDoCampo(
  farmId: string,
  perfil: PerfilCampo,
): Promise<ResultadoBuscaCampo> {
  const isForeman = perfil.role === 'foreman';
  const retiroIds = perfil.retiro_ids ?? [];
  const filtrarPorRetiro = isForeman && retiroIds.length > 0;

  let retirosQuery = supabase.from('retiros').select('*').eq('farm_id', farmId).order('name');
  let pasturesQuery = supabase
    .from('pastures')
    .select('*, retiros!inner(*)')
    .eq('retiros.farm_id', farmId)
    .order('name');
  if (filtrarPorRetiro) {
    retirosQuery = retirosQuery.in('id', retiroIds);
    pasturesQuery = pasturesQuery.in('retiro_id', retiroIds);
  }

  const [fd, rd, pd, sd] = await Promise.all([
    supabase.from('farms').select('*').eq('id', farmId).single(),
    retirosQuery,
    pasturesQuery,
    supabase.from('supplements').select('*').eq('farm_id', farmId),
  ]);

  const dados: Partial<DadosCampo> = {};
  const erros: Partial<Record<ChaveCampo, string>> = {};

  if (fd.error || !fd.data) erros.farm = fd.error?.message ?? 'Fazenda não encontrada';
  else dados.farm = fd.data as unknown as Farm;

  if (rd.error) erros.retiros = rd.error.message;
  else dados.retiros = ordenarPorNome((rd.data ?? []) as Retiro[]);

  if (pd.error) erros.pastures = pd.error.message;
  else dados.pastures = (pd.data ?? []) as Pasture[];

  if (sd.error) erros.supplements = sd.error.message;
  else dados.supplements = (sd.data ?? []) as Supplement[];

  // Lotes: só ativos. Para o capataz, só os dos pastos dos retiros dele —
  // filtrando pelos IDs dos pastos que acabaram de vir (antes passava um
  // query builder dentro do filtro e o servidor respondia 400).
  if (filtrarPorRetiro && !dados.pastures) {
    erros.lots = 'Pastos não carregados; não dá para filtrar os lotes do retiro';
  } else {
    let lotsQuery = supabase
      .from('lots')
      .select('*')
      .eq('farm_id', farmId)
      .is('arquivado_em', null);
    if (filtrarPorRetiro) {
      const idsDosPastos = (dados.pastures ?? []).map((p) => p.id);
      lotsQuery = lotsQuery.in('pasture_id', idsDosPastos);
    }
    const ld =
      filtrarPorRetiro && (dados.pastures ?? []).length === 0
        ? { data: [] as Lot[], error: null }
        : await lotsQuery;
    if (ld.error) erros.lots = ld.error.message;
    else dados.lots = lotesDaRotaDeCampo((ld.data ?? []) as Lot[], dados.pastures);
  }

  // Cache: só o que veio certo, sem expiração, por fazenda + usuário
  const contextKey = contextoCacheCampo(farmId, perfil.id);
  await Promise.all(
    CHAVES.filter((k) => dados[k] !== undefined).map((k) =>
      cacheOfflineData(k, dados[k], { contextKey, ttl: TTL_SEM_EXPIRACAO }).catch((err) =>
        console.warn(`[Campo] Falha ao salvar cache de ${k}:`, err),
      ),
    ),
  );

  return { dados, erros };
}

/** Lê o cache do campo desta fazenda/usuário. `salvoEm` = gravação mais antiga. */
export async function lerDadosDoCampoEmCache(
  farmId: string,
  userId: string,
): Promise<{ dados: Partial<DadosCampo>; salvoEm: number | null }> {
  const contextKey = contextoCacheCampo(farmId, userId);
  const dados: Partial<DadosCampo> = {};
  for (const k of CHAVES) {
    const valor = await getCachedData<DadosCampo[typeof k]>(k, contextKey);
    if (valor !== null && valor !== undefined) {
      (dados as Record<string, unknown>)[k] = valor;
    }
  }
  if (dados.lots) dados.lots = lotesDaRotaDeCampo(dados.lots, dados.pastures);

  let salvoEm: number | null = null;
  try {
    const meta = await getAllCachedMetadata();
    const datas = meta
      .filter((m) => m.compoundKey.endsWith(`_${contextKey}`))
      .map((m) => m.cachedAt);
    salvoEm = datas.length > 0 ? Math.min(...datas) : null;
  } catch {
    salvoEm = null;
  }
  return { dados, salvoEm };
}
