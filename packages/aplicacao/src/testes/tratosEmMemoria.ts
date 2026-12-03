import type { TratoExecutado } from '@central/dominio';
import type { LeitorDosTratos, OperacaoNoCampo } from '../tratos/portas.ts';

export type TratosEmMemoria = {
  readonly operacoes: ReadonlyArray<OperacaoNoCampo>;
  readonly executados: ReadonlyArray<TratoExecutado>;
};

export function criarLeitorDosTratosEmMemoria(estado: TratosEmMemoria): LeitorDosTratos {
  return {
    lerOperacaoVigente: (_fazendaId, operacaoId) =>
      Promise.resolve({
        ok: true,
        valor: estado.operacoes.find((noCampo) => noCampo.operacao.id === operacaoId) ?? null,
      }),
    lerTratosExecutados: (_fazendaId, operacaoId) =>
      Promise.resolve({
        ok: true,
        valor: estado.executados.filter((executado) => executado.operacaoId === operacaoId),
      }),
  };
}
