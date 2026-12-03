import type { LancamentoDeDistribuicaoDaTelaDeRotina } from '@central/aplicacao';

export const TODOS_OS_RETIROS = 'todos';

export function filtrarPorRetiro(lancamentos: readonly LancamentoDeDistribuicaoDaTelaDeRotina[], retiro: string) {
  return retiro === TODOS_OS_RETIROS ? lancamentos : lancamentos.filter((item) => item.retiro === retiro);
}
