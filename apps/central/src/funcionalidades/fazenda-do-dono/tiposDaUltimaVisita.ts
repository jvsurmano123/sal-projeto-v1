import type { EstadoDaAcaoNoRelatorio } from '@central/dominio';

export type SituacaoDaAcaoCombinada = EstadoDaAcaoNoRelatorio | 'cancelada';

export type AcaoCombinada = {
  readonly id: string;
  readonly titulo: string;
  readonly responsavel: string;
  readonly prazo: string;
  readonly situacao: SituacaoDaAcaoCombinada | null;
};

export type RelatorioNoInicio = {
  readonly resumo: string;
  readonly combinamos: ReadonlyArray<AcaoCombinada>;
};

export type UltimaVisitaDaFazenda = {
  readonly entregaId: string;
  readonly quando: string;
  readonly consultor: string;
  readonly entregue: string;
  readonly versao: number;
  readonly arquivo: string;
  readonly relatorio: RelatorioNoInicio | null;
};
