import type { Fuso, OperacaoDoTrato, TratoExecutado } from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';

export type RetiroDoPasto = { readonly pastoId: string; readonly retiroId: string };

export type OperacaoNoCampo = {
  readonly operacao: OperacaoDoTrato;
  readonly fusoDaFazenda: Fuso;
  readonly retiroDosPastos: ReadonlyArray<RetiroDoPasto>;
};

export type LeitorDosTratos = {
  readonly lerOperacaoVigente: (fazendaId: string, operacaoId: string) => Leitura<OperacaoNoCampo | null>;
  readonly lerTratosExecutados: (fazendaId: string, operacaoId: string) => Leitura<ReadonlyArray<TratoExecutado>>;
};
