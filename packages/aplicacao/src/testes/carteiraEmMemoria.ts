import { falha, sucesso } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { FazendaComVinculo, LeitorDaCarteira, ResumoDaCarteira } from '../carteira/portas.ts';

export type FazendaEmMemoria = Omit<FazendaComVinculo, 'municipio' | 'uf' | 'ativa'> &
  Partial<Pick<FazendaComVinculo, 'municipio' | 'uf' | 'ativa'>>;

export function criarLeitorDaCarteiraEmMemoria(
  fazendasPorUsuario: Readonly<Record<string, ReadonlyArray<FazendaEmMemoria>>>,
  falhaAoLer?: FalhaDeConexao,
  resumo: Partial<ResumoDaCarteira> = {},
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
    lerResumoDaCarteira: (fazendaIds, clienteIds) => {
      if (falhaAoLer !== undefined) return Promise.resolve(falha(falhaAoLer));
      return Promise.resolve(
        sucesso({
          saudes: (resumo.saudes ?? []).filter((saude) => fazendaIds.includes(saude.fazendaId)),
          contratos: (resumo.contratos ?? []).filter((contrato) => clienteIds.includes(contrato.clienteId)),
          ultimasVisitas: (resumo.ultimasVisitas ?? []).filter((visita) => fazendaIds.includes(visita.fazendaId)),
          alertas: (resumo.alertas ?? []).filter((alerta) => fazendaIds.includes(alerta.fazendaId)),
        }),
      );
    },
  };
}
