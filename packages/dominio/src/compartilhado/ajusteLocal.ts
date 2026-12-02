import { falha, sucesso, type Resultado } from './resultado.ts';

export type AjusteLocal<V> = { readonly justificativa: string; readonly valores: Partial<V> };

export type ErroDeAjusteLocal =
  | { readonly codigo: 'ajuste_local_sem_justificativa' }
  | { readonly codigo: 'ajuste_local_sem_valor' }
  | { readonly codigo: 'campo_nao_ajustavel'; readonly campo: string };

export function validarAjusteLocal<V>(
  ajuste: AjusteLocal<V>,
  camposAjustaveis: ReadonlyArray<keyof V>,
): Resultado<Partial<V>, ErroDeAjusteLocal> {
  if (ajuste.justificativa.trim() === '') {
    return falha({ codigo: 'ajuste_local_sem_justificativa' });
  }
  const campos = Object.keys(ajuste.valores);
  if (campos.length === 0) {
    return falha({ codigo: 'ajuste_local_sem_valor' });
  }
  const campoNaoAjustavel = campos.find((campo) => !camposAjustaveis.some((ajustavel) => ajustavel === campo));
  if (campoNaoAjustavel !== undefined) {
    return falha({ codigo: 'campo_nao_ajustavel', campo: campoNaoAjustavel });
  }
  return sucesso(ajuste.valores);
}
