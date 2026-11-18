/**
 * Leituras do banco local (pacote de campo) para as telas de GESTÃO
 * (dashboard, relatórios, equipe, configurações, suplementos, confinamento,
 * reposição, agronomia).
 *
 * Essas telas buscam no servidor quando estão online. Quando o servidor falha
 * ou o aparelho está offline, caem aqui: as tabelas do pacote, pelo escopo do
 * perfil, com os joins que o servidor fazia montados em JS.
 *
 * O pacote já respeita o RLS (o capataz só recebe lotes, pastos e
 * distribuições dos retiros dele). Os filtros daqui repetem os das consultas
 * do servidor (fazenda, retiros do capataz) para dar o mesmo resultado.
 */
import { lerMeta, lerTabela, ordenarPorNome, type Escopo, type MetaEscopo } from './bancoLocal';
import type { Lot, Pasture, Profile, Retiro } from '@/types';

/** Linha local sem o campo técnico `escopo`. */
export function semEscopo<T extends { escopo?: unknown }>(linha: T): Omit<T, 'escopo'> {
  const { escopo: _escopo, ...resto } = linha;
  void _escopo;
  return resto;
}

/** Campos do perfil que os filtros usam (fazenda e retiros do capataz). */
export type PerfilLeitura =
  | (Partial<Pick<Profile, 'farm_id' | 'retiro_ids'>> & { role?: Profile['role'] | null })
  | null
  | undefined;

/**
 * Retiros que o perfil enxerga: `null` = todos (admin e demais papéis);
 * conjunto = capataz. FALHA FECHADA: capataz com `retiro_ids` vazio ou ausente
 * recebe um conjunto VAZIO (nenhum retiro), nunca `null`. Regra única, usada
 * por todos os leitores locais (gestão e campo).
 */
export function retirosDoCapataz(profile: PerfilLeitura): Set<string> | null {
  if (profile?.role !== 'foreman') return null;
  return new Set(profile.retiro_ids ?? []);
}

/**
 * Ids de retiro para filtrar uma CONSULTA ONLINE do capataz (`.in(coluna, ids)`):
 * `null` = sem filtro (admin e demais papéis); capataz sem vínculo recebe `[]`
 * (a consulta volta vazia), nunca "a fazenda inteira". Mesma regra de `retirosDoCapataz`.
 */
export function retiroIdsParaConsulta(profile: PerfilLeitura): string[] | null {
  const retiros = retirosDoCapataz(profile);
  return retiros ? [...retiros] : null;
}

/** Capataz sem nenhum retiro vinculado (vazio/ausente, p.ex. fallback `select('*')` ou cache antigo). */
export function capatazSemRetiros(profile: PerfilLeitura): boolean {
  const ids = retirosDoCapataz(profile);
  return ids !== null && ids.size === 0;
}

/** Texto do estado vazio mostrado ao capataz sem retiros (nunca a lista completa). */
export const MENSAGEM_CAPATAZ_SEM_RETIROS =
  'Você ainda não está vinculado a nenhum retiro — peça ao administrador.';


/** Retiros da fazenda (só os do capataz, se for capataz), em ordem de nome. */
export async function lerRetirosLocais(escopo: Escopo, profile: PerfilLeitura): Promise<Retiro[]> {
  const doCapataz = retirosDoCapataz(profile);
  const linhas = (await lerTabela('retiros', escopo))
    .filter((r) => !profile?.farm_id || r.farm_id === profile.farm_id)
    .filter((r) => !doCapataz || doCapataz.has(r.id))
    .map((r) => semEscopo(r) as Retiro);
  return ordenarPorNome(linhas);
}

export type PastoComRetiro = Pasture & { retiros: Retiro };

/**
 * Pastos com o retiro embutido, como `pastures.select('*, retiros!inner(*)')`:
 * pasto sem retiro da fazenda fica de fora (inner join).
 */
export async function lerPastosComRetiro(escopo: Escopo, profile: PerfilLeitura): Promise<PastoComRetiro[]> {
  const [pastos, retiros] = await Promise.all([lerTabela('pastures', escopo), lerTabela('retiros', escopo)]);
  const doCapataz = retirosDoCapataz(profile);
  const retiroPorId = new Map(
    retiros
      .filter((r) => !profile?.farm_id || r.farm_id === profile.farm_id)
      .map((r) => [r.id, semEscopo(r) as Retiro]),
  );
  const linhas: PastoComRetiro[] = [];
  for (const p of pastos) {
    const retiro = retiroPorId.get(p.retiro_id);
    if (!retiro) continue;
    if (doCapataz && !doCapataz.has(p.retiro_id)) continue;
    linhas.push({ ...(semEscopo(p) as Pasture), retiros: retiro });
  }
  return ordenarPorNome(linhas);
}

/** Lotes da fazenda (ativos e arquivados, como `lots.eq('farm_id', ...)`). */
export async function lerLotesLocais(escopo: Escopo, farmId: string | null | undefined): Promise<Lot[]> {
  return (await lerTabela('lots', escopo))
    .filter((l) => !farmId || l.farm_id === farmId)
    .map((l) => semEscopo(l) as Lot);
}

/** Dias de histórico que o pacote traz em cada conjunto com janela. */
export const DIAS_JANELA_PACOTE = {
  distribuicoes: 60,
  transferencias: 90,
  mortes: 365,
  nascimentos: 365,
} as const;

export type ConjuntoComJanela = keyof typeof DIAS_JANELA_PACOTE;

/**
 * Primeiro dia (AAAA-MM-DD) do histórico que o aparelho tem de um conjunto.
 * Usa a janela que o servidor mandou; sem ela, conta os dias a partir do pacote.
 */
export function inicioJanelaLocal(meta: MetaEscopo | undefined, conjunto: ConjuntoComJanela): string | null {
  if (!meta) return null;
  const doServidor = meta.janelas?.[`${conjunto}_desde`];
  if (typeof doServidor === 'string' && doServidor.length >= 10) return doServidor.slice(0, 10);
  const inicio = new Date(meta.ultimoPacoteEm - DIAS_JANELA_PACOTE[conjunto] * 24 * 60 * 60 * 1000);
  return inicio.toISOString().slice(0, 10);
}

/** Atalho: lê a meta do escopo e devolve o início da janela do conjunto. */
export async function lerInicioJanelaLocal(escopo: Escopo | null, conjunto: ConjuntoComJanela): Promise<string | null> {
  if (!escopo) return null;
  return inicioJanelaLocal(await lerMeta(escopo), conjunto);
}

/** Dia seguinte de um AAAA-MM-DD (para filtro `< dia seguinte` no servidor). */
export function diaSeguinte(dia: string): string {
  const [a, m, d] = dia.split('-').map(Number);
  const proximo = new Date(Date.UTC(a, m - 1, d + 1));
  return proximo.toISOString().slice(0, 10);
}

/** Texto padrão do aviso de período limitado ao que está no aparelho. */
export function avisoJanelaOffline(conjunto: ConjuntoComJanela = 'distribuicoes'): string {
  return `Offline: mostrando os últimos ${DIAS_JANELA_PACOTE[conjunto]} dias salvos no aparelho.`;
}
