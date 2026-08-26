import type { Profile } from '@/types';

/**
 * Gera a chave de contexto usada para particionar o cache offline do rebanho
 * (lots/pastures), isolando dados por fazenda e, no caso de capatazes, por retiro.
 * Deve ser a MESMA usada pelo hook `useHerd` e pelo `preCacheAllData`.
 */
export function getHerdContextKey(profile: Profile | null): string {
  return profile?.role === 'foreman'
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-')}`
    : (profile?.role || 'guest');
}
