import { autorizar, type DecisaoDeAutorizacao } from '@central/dominio';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';

export type AcaoDoRebanhoSemRetiro = 'transferir_entre_pastos' | 'comprar_vender_ou_abater';

export function useDecisaoDaAcao(tipo: AcaoDoRebanhoSemRetiro): DecisaoDeAutorizacao | null {
  const { perfil, fazendaId } = useFazendaNoCampo();
  const autorizado = autorizar(perfil.usuario, { tipo }, { id: fazendaId });
  return autorizado.ok ? autorizado.valor.decisao : null;
}
