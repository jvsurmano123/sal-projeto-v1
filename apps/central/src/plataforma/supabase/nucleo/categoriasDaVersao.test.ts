import { describe, expect, it } from 'vitest';
import {
  lerCategoriasDaVersao,
  type ClienteDeCategoriasDaVersao,
  type CategoriaDaVersao,
} from './categoriasDaVersao.ts';

const VERSAO_DO_DOCUMENTO = 'documento-versao-1';

const DA_V1: ReadonlyArray<CategoriaDaVersao> = [
  { id: 'categoria-v1', codigo: 'garrote', nome: 'Garrote da v1', tecnica: false, ordem: 5 },
];

const DA_V2: ReadonlyArray<CategoriaDaVersao> = [
  { id: 'categoria-v2', codigo: 'garrote', nome: 'Garrote da v2', tecnica: false, ordem: 5 },
];

type Chamada = { readonly nome: string; readonly argumentos: { readonly p_documento_versao_id: string } };

function clienteQueRespondePorVersao(chamadas: Chamada[]): ClienteDeCategoriasDaVersao {
  return {
    rpc: (nome, argumentos) => {
      chamadas.push({ nome, argumentos });
      const data = argumentos.p_documento_versao_id === VERSAO_DO_DOCUMENTO ? DA_V1 : DA_V2;
      return Promise.resolve({ data, error: null, status: 200 });
    },
  };
}

describe('D-047 · a leitura da categoria segue a versão do documento publicado', () => {
  it('pede as categorias da versão do documento, não as vigentes', async () => {
    const chamadas: Chamada[] = [];
    const lido = await lerCategoriasDaVersao(clienteQueRespondePorVersao(chamadas), VERSAO_DO_DOCUMENTO);

    expect(chamadas).toEqual([
      { nome: 'categorias_da_versao_do_documento', argumentos: { p_documento_versao_id: VERSAO_DO_DOCUMENTO } },
    ]);
    expect(lido).toEqual({ ok: true, valor: DA_V1 });
  });

  it('devolve a falha do servidor em vez de inventar categorias', async () => {
    const cliente: ClienteDeCategoriasDaVersao = {
      rpc: () => Promise.resolve({ data: null, error: { message: 'sem rede' }, status: 0 }),
    };

    expect(await lerCategoriasDaVersao(cliente, VERSAO_DO_DOCUMENTO)).toEqual({ ok: false, status: 0 });
  });
});
