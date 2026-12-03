import type { OrigemDosDados } from './tipos.ts';

export type ItemDaDiferenca = {
  readonly categoria: string;
  readonly de: number;
  readonly para: number;
  readonly suplemento: string;
};

export type EntregaParaAprovar = {
  readonly id: string;
  readonly titulo: string;
  readonly detalhe: string;
  readonly quando: string;
  readonly estado: string;
  readonly baseadoEm: string;
  readonly celulasAlteradas: number | null;
  readonly nucleoPrevistoEmToneladas: number | null;
  readonly foraDaTolerancia: number | null;
  readonly diferenca: ReadonlyArray<ItemDaDiferenca>;
};

export type GastoDoMes = {
  readonly id: string;
  readonly descricao: string;
  readonly valor: number;
  readonly comprovante: 'nota_fiscal' | 'foto_do_odometro' | 'sem_comprovante';
};

export type DespesaDoConsultor = {
  readonly id: string;
  readonly consultor: string;
  readonly mes: string;
  readonly quilometros: number;
  readonly valorPorQuilometro: number;
  readonly origemDoKm: 'foto' | 'estimado';
  readonly gastos: ReadonlyArray<GastoDoMes>;
};

export type AprovacoesDeExemplo = {
  readonly origem: OrigemDosDados;
  readonly regiao: string;
  readonly entregas: ReadonlyArray<EntregaParaAprovar>;
  readonly despesas: ReadonlyArray<DespesaDoConsultor>;
};
