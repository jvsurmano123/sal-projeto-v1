import { falha, sucesso, type Resultado } from '@central/dominio';
import type { CochoJaGuardado } from './lancarNoCampo.ts';
import { temOutraNoCocho, type ConfirmacaoDaSegunda } from './outraNoCocho.ts';
import type { CofreDoCampo, ItemDaFila } from './portas.ts';

export type ComandoDeTentarDeNovo = ConfirmacaoDaSegunda & {
  readonly fazendaId: string;
  readonly id: string;
  readonly autorId: string;
};

export type ErroDeTentarDeNovo =
  CochoJaGuardado | { readonly codigo: 'nao_encontrado' | 'so_o_que_foi_recusado' | 'de_outra_pessoa' };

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
    const { lancamento } = item;
    const noCocho = { id, fazendaId, diaFato: lancamento.diaFato, fato: lancamento };
    if (segundaDistribuicao !== 'confirmada' && (await temOutraNoCocho(cofre, fila, noCocho)))
      return falha({ codigo: 'cocho_ja_lancado_no_aparelho' });
    await cofre.reabrir(id);
    return sucesso(null);
  };
}
