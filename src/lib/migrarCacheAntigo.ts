/**
 * Migração do cache antigo (CacheEngine / idb-keyval) para o banco local.
 *
 * Na primeira abertura depois da atualização do app, o peão pode já estar no
 * pasto, sem sinal. Se o escopo ainda não recebeu nenhum pacote, montamos um
 * pacote PARCIAL com o que as telas antigas deixaram no cache, para ele não
 * ficar sem dados. O pacote leva a data do dado mais antigo usado (o selo
 * mostra a idade real) e `origem: 'cache-antigo'`, e é trocado pelo pacote do
 * servidor assim que houver internet.
 *
 * Fontes (chaves `cache_<chave>` do CacheEngine, metadados em `cache_metadata`):
 * - Modo Campo (`dadosCampo.ts`): `<conj>_campo_<farm>_<user>` — a melhor
 *   fonte, já separada por fazenda e usuário;
 * - Rebanho/pastos (`useHerd`, `usePastures`, `useDashboard`): `{ data }` em
 *   `lots_<farm>_<ctx>`, `pastures_<farm>_<ctx>`, `retiros_<farm>[_<ctx>]`,
 *   `supplements_<farm>`, `breeds_<farm>`, `farm_<farm>`; `<ctx>` é o papel
 *   (`admin`, ...) ou `fmn_<user>_<retiros>` para o capataz;
 * - `MobileHome`: `lots_<farm>`, `pastures_<farm>`;
 * - `useBirths`: `births_<farm>`; `useMortality`: `mortes_<farm>`;
 * - `pastoService`: `retiros_list_<farm>`, `pastos_disponiveis` (`{ pastos }`);
 * - `preCache`: `reports_distributions_<farm>`, `reports_transfers`, `team`;
 * - `useAuth`: perfil em `profile_<user>`.
 *
 * Isolamento: para o capataz, lotes, pastos, distribuições e pastos
 * disponíveis só vêm de chaves que levam o id DELE (o cache por fazenda pode
 * ter sido gravado por um admin no mesmo aparelho e mostraria retiros que ele
 * não vê). Linhas de outra fazenda são descartadas.
 *
 * As chaves antigas NÃO são apagadas: as filas de envio também vivem no
 * idb-keyval. A migração fica marcada em `kv` (`migracao_cache_antigo_v1:<escopo>`)
 * e não roda de novo.
 */
import { getAllCachedMetadata, getCachedData } from './CacheEngine';
import {
  bancoLocal,
  escopoDe,
  gravarPacote,
  TABELAS_DO_PACOTE,
  VERSAO_PACOTE,
  type PacoteDeCampo,
  type PerfilDoPacote,
  type TabelaDoPacote,
} from './bancoLocal';
import type { AlvoPacote } from './pacoteDeCampo';
import type { Profile } from '@/types';

export type ResultadoMigracao = 'migrado' | 'ja-tinha-pacote' | 'nada-a-migrar' | 'ja-migrado';

export function chaveMigracaoCacheAntigo(escopo: string): string {
  return `migracao_cache_antigo_v1:${escopo}`;
}

type Linha = Record<string, unknown>;
type LinhaComId = Linha & { id: string };

/** Como o dado está guardado na chave antiga. */
type Formato =
  | 'lista' // T[]
  | 'envelope' // { data: T[] }
  | 'objeto' // T
  | 'envelope-objeto' // { data: T } ou { data: T[] } de um item só
  | 'pastos'; // { pastos: T[] }

interface Fonte {
  /** Chave composta exata, ou função que escolhe entre as chaves existentes. */
  chave: string | ((chaves: string[]) => string[]);
  formato: Formato;
  /** Só serve para quem NÃO é capataz (chave sem o id do usuário). */
  soQuemNaoECapataz?: boolean;
}

/** Colunas de join que o cache antigo embutia e o pacote não tem. */
const JOINS_EMBUTIDOS = ['lots', 'pastures', 'supplements', 'retiros', 'retiro_capatazes'];

function ehLinha(v: unknown): v is LinhaComId {
  return !!v && typeof v === 'object' && !Array.isArray(v) && typeof (v as Linha).id === 'string';
}

function extrairLinhas(valor: unknown, formato: Formato): unknown[] | null {
  if (valor === null || valor === undefined) return null;
  switch (formato) {
    case 'lista':
      return Array.isArray(valor) ? valor : null;
    case 'objeto':
      return typeof valor === 'object' && !Array.isArray(valor) ? [valor] : null;
    case 'envelope':
    case 'envelope-objeto': {
      const data = (valor as { data?: unknown }).data;
      if (Array.isArray(data)) return data;
      if (formato === 'envelope-objeto' && data && typeof data === 'object') return [data];
      return null;
    }
    case 'pastos': {
      const pastos = (valor as { pastos?: unknown }).pastos;
      return Array.isArray(pastos) ? pastos : null;
    }
  }
}

function porPrefixo(prefixo: string) {
  return (chaves: string[]) => chaves.filter((k) => k.startsWith(prefixo)).sort();
}

/** Fontes por conjunto, da melhor para a pior. Usa a primeira que tiver linhas válidas. */
function fontesDe(farmId: string, userId: string, papel: string | undefined): Partial<Record<TabelaDoPacote, Fonte[]>> {
  const campo = `campo_${farmId}_${userId}`;
  const capataz = `fmn_${userId}_`;
  const ctxPapel = papel && papel !== 'foreman' ? papel : null;

  return {
    farms: [
      { chave: `farm_${campo}`, formato: 'objeto' },
      { chave: `farm_${farmId}`, formato: 'envelope-objeto' },
      { chave: 'farm', formato: 'objeto' },
    ],
    retiros: [
      { chave: `retiros_${campo}`, formato: 'lista' },
      { chave: `retiros_${farmId}`, formato: 'envelope' },
      { chave: `retiros_list_${farmId}`, formato: 'lista' },
      { chave: porPrefixo(`retiros_${farmId}_${capataz}`), formato: 'envelope' },
      ...(ctxPapel ? [{ chave: `retiros_${farmId}_${ctxPapel}`, formato: 'envelope' as const }] : []),
      { chave: 'retiros', formato: 'lista' },
    ],
    pastures: [
      { chave: `pastures_${campo}`, formato: 'lista' },
      { chave: porPrefixo(`pastures_${farmId}_${capataz}`), formato: 'envelope' },
      ...(ctxPapel ? [{ chave: `pastures_${farmId}_${ctxPapel}`, formato: 'envelope' as const }] : []),
      { chave: `pastures_${farmId}`, formato: 'envelope', soQuemNaoECapataz: true },
    ],
    supplements: [
      { chave: `supplements_${campo}`, formato: 'lista' },
      { chave: `supplements_${farmId}`, formato: 'envelope' },
      { chave: 'supplements', formato: 'lista' },
    ],
    lots: [
      { chave: `lots_${campo}`, formato: 'lista' },
      { chave: porPrefixo(`lots_${farmId}_${capataz}`), formato: 'envelope' },
      ...(ctxPapel ? [{ chave: `lots_${farmId}_${ctxPapel}`, formato: 'envelope' as const }] : []),
      { chave: `lots_${farmId}`, formato: 'envelope', soQuemNaoECapataz: true },
    ],
    breeds: [
      { chave: `breeds_${farmId}`, formato: 'envelope' },
      { chave: 'breeds', formato: 'lista' },
    ],
    profiles: [{ chave: 'team', formato: 'envelope' }],
    mortes: [{ chave: `mortes_${farmId}`, formato: 'envelope' }],
    nascimentos: [
      { chave: `births_${farmId}`, formato: 'envelope' },
      { chave: 'births', formato: 'lista' },
    ],
    distribuicoes: [
      { chave: `reports_distributions_${farmId}`, formato: 'envelope', soQuemNaoECapataz: true },
    ],
    transferencias: [{ chave: 'reports_transfers', formato: 'envelope' }],
    pastos_disponiveis: [{ chave: 'pastos_disponiveis', formato: 'pastos', soQuemNaoECapataz: true }],
    // Insumos completos que as telas de Estoque e Fabricação guardavam (useOfflineData).
    supplement_ingredients: [
      { chave: `estoque_ingredients_${farmId}`, formato: 'envelope' },
      { chave: `fab_ingredients_${farmId}`, formato: 'envelope' },
    ],
  };
}

/** Linha pertence a outra fazenda? (só quando dá para saber pela própria linha) */
function deOutraFazenda(tabela: TabelaDoPacote, linha: Linha, farmId: string): boolean {
  if (tabela === 'farms') return linha.id !== farmId;
  if (typeof linha.farm_id === 'string') return linha.farm_id !== farmId;
  if (tabela === 'pastures') {
    const retiro = linha.retiros as { farm_id?: unknown } | null | undefined;
    if (retiro && typeof retiro === 'object' && typeof retiro.farm_id === 'string') return retiro.farm_id !== farmId;
  }
  return false;
}

function limparLinha(tabela: TabelaDoPacote, linha: Linha): Linha {
  const limpa: Linha = { ...linha };
  for (const join of JOINS_EMBUTIDOS) {
    if (join in limpa && limpa[join] !== null && typeof limpa[join] === 'object') delete limpa[join];
  }
  delete limpa.escopo;
  if (tabela === 'nascimentos') {
    limpa.details = Array.isArray(linha.details) ? linha.details.filter(ehLinha) : [];
  }
  return limpa;
}

interface ConjuntoLido {
  linhas: Linha[];
  cachedAt: number | null;
}

async function lerConjunto(
  tabela: TabelaDoPacote,
  fontes: Fonte[],
  ehCapataz: boolean,
  chavesExistentes: string[],
  cachedAtPorChave: Map<string, number>,
  farmId: string,
): Promise<ConjuntoLido | null> {
  for (const fonte of fontes) {
    if (fonte.soQuemNaoECapataz && ehCapataz) continue;
    const chaves = typeof fonte.chave === 'string' ? [fonte.chave] : fonte.chave(chavesExistentes);
    for (const chave of chaves) {
      let valor: unknown;
      try {
        valor = await getCachedData<unknown>(chave);
      } catch {
        continue;
      }
      const brutas = extrairLinhas(valor, fonte.formato);
      if (!brutas) continue;
      const vistas = new Set<string>();
      const linhas: Linha[] = [];
      for (const bruta of brutas) {
        // Linha inválida (ex.: `[null]` do preCache antigo) é descartada.
        if (!ehLinha(bruta) || deOutraFazenda(tabela, bruta, farmId) || vistas.has(bruta.id)) continue;
        vistas.add(bruta.id);
        linhas.push(limparLinha(tabela, bruta));
      }
      if (linhas.length === 0) continue;
      const doEnvelope = (valor as { cachedAt?: unknown }).cachedAt;
      const cachedAt =
        cachedAtPorChave.get(chave) ?? (typeof doEnvelope === 'number' ? doEnvelope : null);
      return { linhas, cachedAt };
    }
  }
  return null;
}

function perfilDoCache(valor: unknown, alvo: AlvoPacote): Partial<Profile> | null {
  if (!valor || typeof valor !== 'object') return null;
  const p = valor as Partial<Profile>;
  if (p.id !== alvo.userId || p.farm_id !== alvo.farmId) return null;
  return p;
}

/**
 * Monta um pacote parcial a partir do cache antigo e grava no banco local,
 * se o escopo ainda não tem pacote. Não apaga nada do cache antigo.
 */
export async function migrarCacheAntigo(
  alvo: AlvoPacote & { perfil?: PerfilDoPacote },
): Promise<ResultadoMigracao> {
  const escopo = escopoDe(alvo.farmId, alvo.userId);
  const db = bancoLocal();
  const chaveKv = chaveMigracaoCacheAntigo(escopo);

  if (await db.kv.get(chaveKv)) return 'ja-migrado';
  if (await db.meta.get(escopo)) {
    await db.kv.put({ chave: chaveKv, valor: { em: Date.now(), resultado: 'ja-tinha-pacote' } });
    return 'ja-tinha-pacote';
  }

  // ─ Perfil: o que veio do chamador, senão o `profile_<id>` do useAuth ─
  const doCache = perfilDoCache(await getCachedData<unknown>(`profile_${alvo.userId}`).catch(() => null), alvo);
  const perfil: PerfilDoPacote | null = alvo.perfil
    ? { ...alvo.perfil, retiro_ids: Array.isArray(alvo.perfil.retiro_ids) ? alvo.perfil.retiro_ids : [] }
    : doCache?.role
      ? {
          id: alvo.userId,
          farm_id: alvo.farmId,
          role: doCache.role,
          full_name: doCache.full_name ?? null,
          retiro_ids: Array.isArray(doCache.retiro_ids) ? doCache.retiro_ids : [],
        }
      : null;

  // ─ Conjuntos ─
  const conjuntos = {} as Record<TabelaDoPacote, Linha[]>;
  for (const t of TABELAS_DO_PACOTE) conjuntos[t] = [];
  const datas: number[] = [];

  if (perfil) {
    const metadados = await getAllCachedMetadata().catch(() => []);
    const chavesExistentes = metadados.map((m) => m.compoundKey);
    const cachedAtPorChave = new Map(metadados.map((m) => [m.compoundKey, m.cachedAt]));
    const ehCapataz = perfil.role === 'foreman';
    const fontes = fontesDe(alvo.farmId, alvo.userId, perfil.role);

    for (const tabela of TABELAS_DO_PACOTE) {
      const fontesDaTabela = fontes[tabela];
      if (!fontesDaTabela) continue;
      const lido = await lerConjunto(tabela, fontesDaTabela, ehCapataz, chavesExistentes, cachedAtPorChave, alvo.farmId);
      if (!lido) continue;
      conjuntos[tabela] = lido.linhas;
      if (lido.cachedAt !== null) datas.push(lido.cachedAt);
    }

    // O próprio usuário sempre na equipe (as telas leem nome/papel dali).
    if (!conjuntos.profiles.some((p) => p.id === alvo.userId)) {
      conjuntos.profiles.push({
        id: alvo.userId,
        farm_id: alvo.farmId,
        role: perfil.role,
        full_name: perfil.full_name,
        created_at: doCache?.created_at ?? null,
      });
    }
  }

  const temDados =
    !!perfil &&
    TABELAS_DO_PACOTE.some((t) => t !== 'profiles' && conjuntos[t].length > 0);

  // Lido o cache (fora do Dexie), confere de novo e grava numa transação só:
  // se o pacote do servidor chegou nesse meio-tempo, ele não é sobrescrito.
  const tabelas = [
    ...TABELAS_DO_PACOTE.map((t) => db[t]),
    db.meta,
    db.outbox,
    db.outbox_meta,
    db.kv,
  ];
  return db.transaction('rw', tabelas, async (): Promise<ResultadoMigracao> => {
    if (await db.kv.get(chaveKv)) return 'ja-migrado';
    if (await db.meta.get(escopo)) {
      await db.kv.put({ chave: chaveKv, valor: { em: Date.now(), resultado: 'ja-tinha-pacote' } });
      return 'ja-tinha-pacote';
    }
    // Sem perfil não dá para montar o pacote; não marca, para tentar de novo
    // quando o perfil estiver disponível.
    if (!perfil) return 'nada-a-migrar';
    if (!temDados) {
      await db.kv.put({ chave: chaveKv, valor: { em: Date.now(), resultado: 'nada-a-migrar' } });
      return 'nada-a-migrar';
    }

    const recebidoEm = datas.length > 0 ? Math.min(...datas) : Date.now();
    const pacote: PacoteDeCampo = {
      versao: VERSAO_PACOTE,
      gerado_em: new Date(recebidoEm).toISOString(),
      farm_id: alvo.farmId,
      user_id: alvo.userId,
      perfil,
      janelas: {},
      ...conjuntos,
    };
    await gravarPacote(pacote, alvo, { recebidoEm, origem: 'cache-antigo' });
    await db.kv.put({ chave: chaveKv, valor: { em: Date.now(), resultado: 'migrado', recebidoEm } });
    return 'migrado';
  });
}
