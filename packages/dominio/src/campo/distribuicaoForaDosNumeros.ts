import type { LancamentoNaFila, NaoRefletido } from './fotoDoAparelho.ts';

export type CochoNoDia = { readonly cochoId: string; readonly dia: string };

function ehDistribuicaoDoCocho({ lancamento }: LancamentoNaFila, { cochoId, dia }: CochoNoDia): boolean {
  return (
    lancamento.tipo === 'distribuicao' &&
    lancamento.diaFato === dia &&
    lancamento.payload.cochoId === cochoId &&
    lancamento.payload.corrigeLancamentoId === undefined
  );
}

export function distribuicoesForaDosNumeros<Item extends LancamentoNaFila>(
  fila: ReadonlyArray<Item>,
  naoRefletidos: ReadonlyArray<Pick<NaoRefletido, 'id'>>,
  cocho: CochoNoDia,
): ReadonlyArray<Item> {
  return fila.filter(
    (item) => naoRefletidos.some(({ id }) => id === item.lancamento.id) && ehDistribuicaoDoCocho(item, cocho),
  );
}
