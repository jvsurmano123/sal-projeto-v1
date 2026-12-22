import { distribuicoesDoCochoNoDia, falha, sucesso, type LancamentoDoCampo, type Resultado } from '@central/dominio';
import type { CochoJaGuardado } from './lancarNoCampo.ts';
import type { CofreDoCampo, ItemDaFila } from './portas.ts';

export type ComandoDeTentarDeNovo = {
  readonly fazendaId: string;
  readonly id: string;
  readonly autorId: string;
  readonly segundaDistribuicao?: 'confirmada';
};

export type ErroDeTentarDeNovo =
  CochoJaGuardado | { readonly codigo: 'nao_encontrado' | 'so_o_que_foi_recusado' | 'de_outra_pessoa' };

const NAO_CONTA_NO_COCHO: ReadonlyArray<ItemDaFila['situacao']> = ['recusado', 'rejeitado', 'anulado'];

type CochoNoDia = { readonly cochoId: string; readonly dia: string };

function cochoQueRecebe(lancamento: LancamentoDoCampo): CochoNoDia | null {
  if (lancamento.tipo !== 'distribuicao' || lancamento.payload.corrigeLancamentoId !== undefined) return null;
  return { cochoId: lancamento.payload.cochoId, dia: lancamento.diaFato };
}

function ocupaOCocho({ situacao, lancamento }: ItemDaFila, { cochoId, dia }: CochoNoDia): boolean {
  if (NAO_CONTA_NO_COCHO.includes(situacao)) return false;
  const recebe = cochoQueRecebe(lancamento);
  return recebe?.cochoId === cochoId && recebe.dia === dia;
}

async function temOutraNoCocho(
  cofre: CofreDoCampo,
  fila: ReadonlyArray<ItemDaFila>,
  { fazendaId, lancamento }: ItemDaFila,
): Promise<boolean> {
  const cocho = cochoQueRecebe(lancamento);
  if (cocho === null) return false;
  if (fila.some((outro) => outro.lancamento.id !== lancamento.id && ocupaOCocho(outro, cocho))) return true;
  const pacote = await cofre.lerPacote(fazendaId);
  if (pacote === null) return false;
  return distribuicoesDoCochoNoDia(pacote, cocho.cochoId, cocho.dia).some(({ id }) => id !== lancamento.id);
}

function conferirItem(item: ItemDaFila, autorId: string): ErroDeTentarDeNovo | null {
  if (item.autorId !== autorId) return { codigo: 'de_outra_pessoa' };
  return item.situacao === 'recusado' ? null : { codigo: 'so_o_que_foi_recusado' };
}

export function criarTentarDeNovoNoCampo({ cofre }: { readonly cofre: CofreDoCampo }) {
  return async (comando: ComandoDeTentarDeNovo): Promise<Resultado<null, ErroDeTentarDeNovo>> => {
    const { fazendaId, id, autorId, segundaDistribuicao } = comando;
    const fila = await cofre.lerFila(fazendaId);
    const item = fila.find(({ lancamento }) => lancamento.id === id);
    if (item === undefined) return falha({ codigo: 'nao_encontrado' });
    const erro = conferirItem(item, autorId);
    if (erro !== null) return falha(erro);
    if (segundaDistribuicao !== 'confirmada' && (await temOutraNoCocho(cofre, fila, item)))
      return falha({ codigo: 'cocho_ja_lancado_no_aparelho' });
    await cofre.reabrir(id);
    return sucesso(null);
  };
}
