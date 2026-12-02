import { falha, sucesso } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { FazendaComVinculo, LeitorDaCarteira } from '../carteira/portas.ts';

export type FazendaEmMemoria = Omit<FazendaComVinculo, 'municipio' | 'uf' | 'ativa'> &
  Partial<Pick<FazendaComVinculo, 'municipio' | 'uf' | 'ativa'>>;

export function criarLeitorDaCarteiraEmMemoria(
  fazendasPorUsuario: Readonly<Record<string, ReadonlyArray<FazendaEmMemoria>>>,
  falhaAoLer?: FalhaDeConexao,
): LeitorDaCarteira {
  return {
    lerFazendasComVinculo: (usuarioId) => {
      if (falhaAoLer !== undefined) return Promise.resolve(falha(falhaAoLer));
      const fazendas = (fazendasPorUsuario[usuarioId] ?? []).map((fazenda) => ({
        municipio: undefined,
        uf: undefined,
        ativa: true,
        ...fazenda,
      }));
      return Promise.resolve(sucesso(fazendas));
    },
  };
}
