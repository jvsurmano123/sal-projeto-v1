import { usePapeisDaSessao } from '../acesso';

export type VisaoDoValor = 'com_valor' | 'sem_valor';

export function useVisaoDoValor(): VisaoDoValor {
  return usePapeisDaSessao().includes('diretoria') ? 'com_valor' : 'sem_valor';
}
