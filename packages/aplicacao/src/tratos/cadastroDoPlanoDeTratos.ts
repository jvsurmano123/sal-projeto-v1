import { sucesso, type CadastroDoPlanoDeTratos, type Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { LeitorDoCadastroDoPlanoDeTratos } from './portas.ts';

export async function lerCadastroDoPlanoDeTratos(
  leitor: LeitorDoCadastroDoPlanoDeTratos,
  fazendaId: string,
): Promise<Resultado<CadastroDoPlanoDeTratos, FalhaDeConexao>> {
  const [insumos, pastos] = await Promise.all([leitor.lerInsumosAtivos(fazendaId), leitor.lerPastosAtivos(fazendaId)]);
  if (!insumos.ok) return insumos;
  if (!pastos.ok) return pastos;
  return sucesso({ insumos: insumos.valor, pastos: pastos.valor });
}
