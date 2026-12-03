import { falha, sucesso, type Resultado } from '@central/dominio';
import type { CofreDoCampo } from './portas.ts';

export type ComandoDeTentarDeNovo = { readonly fazendaId: string; readonly id: string; readonly autorId: string };

export type ErroDeTentarDeNovo = { readonly codigo: 'nao_encontrado' | 'so_o_que_foi_recusado' | 'de_outra_pessoa' };

export function criarTentarDeNovoNoCampo({ cofre }: { readonly cofre: CofreDoCampo }) {
  return async ({ fazendaId, id, autorId }: ComandoDeTentarDeNovo): Promise<Resultado<null, ErroDeTentarDeNovo>> => {
    const item = (await cofre.lerFila(fazendaId)).find(({ lancamento }) => lancamento.id === id);
    if (item === undefined) return falha({ codigo: 'nao_encontrado' });
    if (item.autorId !== autorId) return falha({ codigo: 'de_outra_pessoa' });
    if (item.situacao !== 'recusado') return falha({ codigo: 'so_o_que_foi_recusado' });
    await cofre.reabrir(id);
    return sucesso(null);
  };
}
