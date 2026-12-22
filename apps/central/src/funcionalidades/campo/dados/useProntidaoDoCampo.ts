import { prontidaoDoCampo } from '../componentes/prontidao.ts';
import { useFazendaNoCampo } from './fazendaNoCampo.tsx';
import { useAparelhoDoCampo } from './useAparelhoDoCampo.ts';
import { useRegistroDoAparelho } from './useRegistroDoAparelho.ts';

export function useProntidaoDoCampo() {
  const { campo, retiroId, perfil, online } = useFazendaNoCampo();
  const { aparelho, pedidoDeProtecao, proteger } = useAparelhoDoCampo();
  const registro = useRegistroDoAparelho();
  const prontidao = prontidaoDoCampo(campo, {
    retiroId,
    usuarioId: perfil.usuarioId,
    aparelho,
    registro,
    conexao: online ? 'com_internet' : 'sem_internet',
  });
  return { prontidao, aparelho, registro, pedidoDeProtecao, proteger };
}

export type ProntidaoNaTela = ReturnType<typeof useProntidaoDoCampo>;
