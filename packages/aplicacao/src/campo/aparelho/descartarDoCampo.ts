import { falha, sucesso, type Resultado } from '@central/dominio';
import type { CofreDoCampo } from './portas.ts';

export type ComandoDeDescartar = { readonly fazendaId: string; readonly id: string; readonly autorId: string };

export type ErroDeDescartar = { readonly codigo: 'nao_encontrado' | 'so_o_que_foi_recusado' | 'de_outra_pessoa' };

export function criarDescartarDoCampo({ cofre }: { readonly cofre: CofreDoCampo }) {
  return async ({ fazendaId, id, autorId }: ComandoDeDescartar): Promise<Resultado<null, ErroDeDescartar>> => {
    const item = (await cofre.lerFila(fazendaId)).find(({ lancamento }) => lancamento.id === id);
    if (item === undefined) return falha({ codigo: 'nao_encontrado' });
    if (item.autorId !== autorId) return falha({ codigo: 'de_outra_pessoa' });
    if (item.situacao !== 'recusado' && item.situacao !== 'rejeitado')
      return falha({ codigo: 'so_o_que_foi_recusado' });
    await cofre.descartar(id);
    return sucesso(null);
  };
}
