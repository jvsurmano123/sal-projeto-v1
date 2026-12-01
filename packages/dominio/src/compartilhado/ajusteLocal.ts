import { falha, sucesso, type Resultado } from './resultado';

export type AjusteLocal<V> = { readonly justificativa: string; readonly valores: Partial<V> };

export type ErroDeAjusteLocal =
  { readonly codigo: 'ajuste_local_sem_justificativa' } | { readonly codigo: 'ajuste_local_sem_valor' };

export function validarAjusteLocal<V>(ajuste: AjusteLocal<V>): Resultado<Partial<V>, ErroDeAjusteLocal> {
  if (ajuste.justificativa.trim() === '') {
    return falha({ codigo: 'ajuste_local_sem_justificativa' });
  }
  if (Object.keys(ajuste.valores).length === 0) {
    return falha({ codigo: 'ajuste_local_sem_valor' });
  }
  return sucesso(ajuste.valores);
}
