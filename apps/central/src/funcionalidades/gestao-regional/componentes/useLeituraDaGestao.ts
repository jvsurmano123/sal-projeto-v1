import { useCallback } from 'react';
import { useRegiaoDaDiretoria } from '../../casca';
import { useLeitura } from '../../comum';
import type { LeituraDeExemplo } from '../portas.ts';

export function useLeituraDaGestao<T>(ler: LeituraDeExemplo<T>) {
  const { regiaoId } = useRegiaoDaDiretoria();
  const comRecorte = useCallback(() => ler({ regiaoId }), [ler, regiaoId]);
  return useLeitura(comRecorte);
}
