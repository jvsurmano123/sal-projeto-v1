import { validarAjusteLocal, type AjusteLocal, type ErroDeAjusteLocal } from '../compartilhado/ajusteLocal.ts';
import { sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  criarParametrosDeManejo,
  type ErroDeParametrosDeManejo,
  type ParametrosDeManejo,
  type ParametrosDeManejoInformados,
} from './parametrosDeManejo.ts';

const CAMPOS_AJUSTAVEIS_DA_FAZENDA = [
  'ofertaDeForragemNasAguas',
  'ofertaDeForragemNaSeca',
  'consumoDoPesoVivo',
  'mesDeInicioDasAguas',
] as const;

export type AjusteLocalDaFazenda = AjusteLocal<
  Pick<ParametrosDeManejoInformados, (typeof CAMPOS_AJUSTAVEIS_DA_FAZENDA)[number]>
>;

export type ErroDoManejoDaFazenda = ErroDeAjusteLocal | ErroDeParametrosDeManejo;

export function parametrosDeManejoDaFazenda(
  padrao: ParametrosDeManejo,
  ajuste?: AjusteLocalDaFazenda,
): Resultado<ParametrosDeManejo, ErroDoManejoDaFazenda> {
  if (ajuste === undefined) {
    return sucesso(padrao);
  }
  const valores = validarAjusteLocal(ajuste, CAMPOS_AJUSTAVEIS_DA_FAZENDA);
  if (!valores.ok) {
    return valores;
  }
  return criarParametrosDeManejo({ ...padrao, ...valores.valor });
}
