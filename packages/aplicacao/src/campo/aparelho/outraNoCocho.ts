import { distribuicoesDoCochoNoDia, type FatoDoCampo } from '@central/dominio';
import type { CofreDoCampo, ItemDaFila } from './portas.ts';

export type ConfirmacaoDaSegunda = { readonly segundaDistribuicao?: 'confirmada' };

type LancamentoNoCocho = {
  readonly id: string;
  readonly fazendaId: string;
  readonly diaFato: string;
  readonly fato: FatoDoCampo;
};

const NAO_CONTA_NO_COCHO: ReadonlyArray<ItemDaFila['situacao']> = ['recusado', 'rejeitado', 'anulado'];

type CochoNoDia = { readonly cochoId: string; readonly dia: string };

function cochoQueRecebe(fato: FatoDoCampo, dia: string): CochoNoDia | null {
  if (fato.tipo !== 'distribuicao' || fato.payload.corrigeLancamentoId !== undefined) return null;
  return { cochoId: fato.payload.cochoId, dia };
}

function ocupaOCocho({ situacao, lancamento }: ItemDaFila, { cochoId, dia }: CochoNoDia): boolean {
  if (NAO_CONTA_NO_COCHO.includes(situacao)) return false;
  const recebe = cochoQueRecebe(lancamento, lancamento.diaFato);
  return recebe?.cochoId === cochoId && recebe.dia === dia;
}

export async function temOutraNoCocho(
  cofre: Pick<CofreDoCampo, 'lerPacote'>,
  fila: ReadonlyArray<ItemDaFila>,
  { id, fazendaId, diaFato, fato }: LancamentoNoCocho,
): Promise<boolean> {
  const cocho = cochoQueRecebe(fato, diaFato);
  if (cocho === null) return false;
  if (fila.some((outro) => outro.lancamento.id !== id && ocupaOCocho(outro, cocho))) return true;
  const pacote = await cofre.lerPacote(fazendaId);
  if (pacote === null) return false;
  return distribuicoesDoCochoNoDia(pacote, cocho.cochoId, cocho.dia).some((outra) => outra.id !== id);
}
