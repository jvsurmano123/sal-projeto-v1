import { validarAjusteLocal, type AjusteLocal, type ErroDeAjusteLocal } from '../compartilhado/ajusteLocal.ts';
import { marcar, type Marca } from '../compartilhado/marca.ts';
import { sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  criarParametrosDaForrageira,
  type ErroDeParametrosDaForrageira,
  type ParametrosDaForrageira,
  type ParametrosDaForrageiraInformados,
} from './parametrosDaForrageira.ts';
import {
  criarParametrosDeManejo,
  type ErroDeParametrosDeManejo,
  type ParametrosDeManejo,
  type ParametrosDeManejoInformados,
} from './parametrosDeManejo.ts';

type CampoDaOferta = 'ofertaDeForragemNasAguas' | 'ofertaDeForragemNaSeca';

const CAMPOS_AJUSTAVEIS_DO_PASTO = [
  'producaoPotencial',
  'diferimento',
  'ofertaDeForragemNasAguas',
  'ofertaDeForragemNaSeca',
] as const;

type CamposDoPasto = Pick<
  ParametrosDaForrageira,
  'producaoPotencial' | 'diferimento' | 'densidadeEmKgMsPorCm' | 'diasDeSafra' | 'alturas'
> &
  Pick<ParametrosDeManejo, CampoDaOferta>;

export type ParametrosDoPasto = Marca<CamposDoPasto, 'ParametrosDoPasto'>;

export type PadraoDoPasto = {
  readonly forrageira: ParametrosDaForrageira;
  readonly manejoDaFazenda: ParametrosDeManejo;
};

export type AjusteLocalDoPasto = AjusteLocal<
  Pick<ParametrosDaForrageiraInformados, 'producaoPotencial' | 'diferimento'> &
    Pick<ParametrosDeManejoInformados, CampoDaOferta>
>;

export type ErroDoPasto = ErroDeAjusteLocal | ErroDeParametrosDaForrageira | ErroDeParametrosDeManejo;

export function parametrosEfetivosDoPasto(
  padrao: PadraoDoPasto,
  ajuste?: AjusteLocalDoPasto,
): Resultado<ParametrosDoPasto, ErroDoPasto> {
  if (ajuste === undefined) {
    return sucesso(montarParametrosDoPasto(padrao));
  }
  const valores = validarAjusteLocal(ajuste, CAMPOS_AJUSTAVEIS_DO_PASTO);
  if (!valores.ok) {
    return valores;
  }
  const forrageira = criarParametrosDaForrageira({ ...padrao.forrageira, ...valores.valor });
  if (!forrageira.ok) {
    return forrageira;
  }
  const manejoDaFazenda = criarParametrosDeManejo({ ...padrao.manejoDaFazenda, ...valores.valor });
  if (!manejoDaFazenda.ok) {
    return manejoDaFazenda;
  }
  return sucesso(montarParametrosDoPasto({ forrageira: forrageira.valor, manejoDaFazenda: manejoDaFazenda.valor }));
}

function montarParametrosDoPasto({ forrageira, manejoDaFazenda }: PadraoDoPasto): ParametrosDoPasto {
  return marcar<CamposDoPasto, 'ParametrosDoPasto'>({
    producaoPotencial: forrageira.producaoPotencial,
    diferimento: forrageira.diferimento,
    densidadeEmKgMsPorCm: forrageira.densidadeEmKgMsPorCm,
    diasDeSafra: forrageira.diasDeSafra,
    alturas: forrageira.alturas,
    ofertaDeForragemNasAguas: manejoDaFazenda.ofertaDeForragemNasAguas,
    ofertaDeForragemNaSeca: manejoDaFazenda.ofertaDeForragemNaSeca,
  });
}
