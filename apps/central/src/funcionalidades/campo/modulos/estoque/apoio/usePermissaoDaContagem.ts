import { autorizar } from '@central/dominio';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';

export function usePermissaoDaContagem(): { readonly liberada: boolean; readonly comAprovacao: boolean } {
  const { perfil, fazendaId } = useFazendaNoCampo();
  const resultado = autorizar(perfil.usuario, { tipo: 'ajustar_estoque' }, { id: fazendaId });
  return {
    liberada: resultado.ok,
    comAprovacao: resultado.ok && resultado.valor.decisao === 'pode_com_aprovacao',
  };
}
