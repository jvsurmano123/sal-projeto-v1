/**
 * Hooks de leitura do banco local (Dexie). Re-renderizam sozinhos quando o
 * pacote de campo chega ou quando a outbox aplica um efeito otimista.
 */
import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  bancoLocal,
  escopoDe,
  type Escopo,
  type LinhaDe,
  type MetaEscopo,
  type TabelaDoPacote,
} from '@/lib/bancoLocal';
import type { Profile } from '@/types';

/** Escopo (`fazenda:usuário`) do perfil logado, ou `null` sem fazenda/usuário. */
export function escopoDoPerfil(profile: Pick<Profile, 'id' | 'farm_id'> | null | undefined): Escopo | null {
  if (!profile?.id || !profile.farm_id) return null;
  return escopoDe(profile.farm_id, profile.id);
}

export function useEscopo(profile: Pick<Profile, 'id' | 'farm_id'> | null | undefined): Escopo | null {
  const id = profile?.id;
  const farmId = profile?.farm_id;
  return useMemo(() => escopoDoPerfil(id && farmId ? { id, farm_id: farmId } : null), [id, farmId]);
}

/** Meta do último pacote do escopo. `meta` é `undefined` se o aparelho nunca recebeu pacote. */
export function useMetaPacote(escopo: Escopo | null): { meta: MetaEscopo | undefined; carregando: boolean } {
  const resultado = useLiveQuery(
    async () => (escopo ? { meta: await bancoLocal().meta.get(escopo) } : { meta: undefined }),
    [escopo],
  );
  return { meta: resultado?.meta, carregando: resultado === undefined };
}

/**
 * Todas as linhas de um conjunto no escopo. `carregando` só é `true` na
 * primeira leitura (IndexedDB responde em milissegundos).
 */
export function useTabelaLocal<T extends TabelaDoPacote>(
  tabela: T,
  escopo: Escopo | null,
): { linhas: LinhaDe<T>[]; carregando: boolean } {
  const linhas = useLiveQuery(
    async () => {
      if (!escopo) return [] as LinhaDe<T>[];
      const t = bancoLocal()[tabela] as unknown as {
        where(i: 'escopo'): { equals(v: Escopo): { toArray(): Promise<LinhaDe<T>[]> } };
      };
      return t.where('escopo').equals(escopo).toArray();
    },
    [tabela, escopo],
  );
  return { linhas: linhas ?? [], carregando: linhas === undefined };
}
