import { sucesso, type Resultado } from '@central/dominio';
import {
  conferirAjuste,
  paraATela,
  type AjusteDoPastoConferido,
  type ComandoDeAjustarParametrosDoPasto,
  type DependenciasDaConferencia,
  type ErroDoAjusteDoPasto,
} from '../ajusteDoPasto.ts';

export type DependenciasDeConferirAjusteDoPasto = DependenciasDaConferencia;

export function criarConferirAjusteDoPasto(dependencias: DependenciasDeConferirAjusteDoPasto) {
  return async function conferirAjusteDoPasto(
    comando: ComandoDeAjustarParametrosDoPasto,
  ): Promise<Resultado<AjusteDoPastoConferido, ErroDoAjusteDoPasto>> {
    const conferido = await conferirAjuste(dependencias, comando);
    return conferido.ok ? sucesso(paraATela(conferido.valor)) : conferido;
  };
}
