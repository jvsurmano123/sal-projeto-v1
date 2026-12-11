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

export type ComprovanteDaDespesa = 'recibo' | 'sem_comprovante' | 'odometro';

export type ParteDaDespesaEnviada = {
  readonly cliente: string;
  readonly valor: number;
  readonly repassar: boolean;
};

export type ItemDaDespesa = {
  readonly id: string;
  readonly consultorId: string;
  readonly consultor: string;
  readonly mes: string;
  readonly dia: string;
  readonly item: string;
  readonly categoria: string;
  readonly fazenda: string;
  readonly valor: number | null;
  readonly comprovante: ComprovanteDaDespesa;
  readonly motivoSemComprovante: string | null;
  readonly km: number | null;
  readonly valorPorKm: number | null;
  readonly origemDoKm: 'foto' | 'estimado' | null;
  readonly fotoUrl: string | null;
  readonly partes: ReadonlyArray<ParteDaDespesaEnviada>;
};

export type DespesaDoConsultor = {
  readonly id: string;
  readonly consultor: string;
  readonly mes: string;
  readonly itens: ReadonlyArray<ItemDaDespesa>;
};

export type AprovacoesDeExemplo = {
  readonly origem: OrigemDosDados;
  readonly regiao: string;
  readonly entregas: ReadonlyArray<EntregaParaAprovar>;
  readonly despesas: ReadonlyArray<DespesaDoConsultor>;
};
