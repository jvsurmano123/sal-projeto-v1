import type { ClienteSupabase } from './clienteSupabase.ts';
import { todas } from './consultaDaGestao.ts';

type LinhaDoValor = {
  readonly contrato_id: string;
  readonly contrato_versao: number;
  readonly mensalidade: number;
  readonly vigente_desde: string | null;
};

const COLUNAS_DO_VALOR = 'contrato_id, contrato_versao, mensalidade, vigente_desde';
const SEM_LINHAS: { readonly data: LinhaDoValor[]; readonly error: null; readonly status: number } = {
  data: [],
  error: null,
  status: 200,
};

export async function souDaDiretoria(cliente: ClienteSupabase): Promise<boolean> {
  const resposta = await cliente.rpc('sou_da_diretoria');
  return resposta.error === null && resposta.data;
}

export async function valoresDoContrato(cliente: ClienteSupabase, contratoId?: string) {
  if (!(await souDaDiretoria(cliente))) return SEM_LINHAS;
  const consulta = cliente.from('contrato_valor').select(COLUNAS_DO_VALOR);
  return contratoId === undefined ? consulta : consulta.eq('contrato_id', contratoId).order('contrato_versao');
}

export async function todasAsLinhasDosValores(cliente: ClienteSupabase) {
  return todas<LinhaDoValor>(Promise.resolve(await valoresDoContrato(cliente)));
}
