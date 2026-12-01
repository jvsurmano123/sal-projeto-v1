import { validarAjusteLocal, type AjusteLocal, type ErroDeAjusteLocal } from '../compartilhado/ajusteLocal';
import { sucesso, type Resultado } from '../compartilhado/resultado';
import {
  criarParametrosDeManejo,
  type ErroDeParametrosDeManejo,
  type ParametrosDeManejo,
  type ParametrosDeManejoInformados,
} from './parametrosDeManejo';

export type AjusteLocalDaFazenda = AjusteLocal<
  Pick<
    ParametrosDeManejoInformados,
    'ofertaDeForragemNasAguas' | 'ofertaDeForragemNaSeca' | 'consumoDoPesoVivo' | 'mesDeInicioDasAguas'
  >
>;

export type ErroDoManejoDaFazenda = ErroDeAjusteLocal | ErroDeParametrosDeManejo;

export function parametrosDeManejoDaFazenda(
  padrao: ParametrosDeManejo,
  ajuste?: AjusteLocalDaFazenda,
): Resultado<ParametrosDeManejo, ErroDoManejoDaFazenda> {
  if (ajuste === undefined) {
    return sucesso(padrao);
  }
  const valores = validarAjusteLocal(ajuste);
  if (!valores.ok) {
    return valores;
  }
  return criarParametrosDeManejo({ ...padrao, ...valores.valor });
}
