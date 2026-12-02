export declare const FUSO_PROVISORIO: string;
export declare const TABELAS_DE_ORIGEM: { fazenda: string; retiro: string; pasto: string };

export type FazendaDeOrigem = { id: string; nome: string };
export type RetiroDeOrigem = { id: string; fazendaOrigemId: string | null; nome: string };
export type PastoDeOrigem = {
  id: string;
  retiroOrigemId: string | null;
  nome: string;
  areaHa: number | null;
  aeePct: number | null;
  especieTexto: string | null;
  especieCodigo: string | null;
  tipoTexto: string | null;
  tipoCodigo: string | null;
};
export type LigacaoDeId = { tabelaOrigem: string; idOrigem: string; tabelaDestino: string; idDestino: string };
export type RevisaoDePasto = {
  pastoOrigemId: string;
  forrageiraCodigo: string | null;
  aeeFracao: number | null;
  revisado: boolean;
};

export type EntradaDoPlano = {
  origem: { fazendas: FazendaDeOrigem[]; retiros: RetiroDeOrigem[]; pastos: PastoDeOrigem[] };
  destino: {
    dePara: LigacaoDeId[];
    forrageiras: Record<string, string>;
    revisoesDePasto: RevisaoDePasto[];
    pastosComParametro: string[];
  };
  autorId: string;
  gerarId: (chave: string) => string;
};

export type PlanoDaEstrutura = {
  clientes: { id: string; nome: string }[];
  fazendas: { id: string; clienteId: string; nome: string; fuso: string }[];
  retiros: { id: string; fazendaId: string; nome: string }[];
  pastos: { id: string; fazendaId: string; retiroId: string; nome: string; areaOficialHa: number | null }[];
  parametros: {
    id: string;
    fazendaId: string;
    pastoId: string;
    forrageiraId: string;
    aeeFracao: number;
    autorId: string;
  }[];
  revisoesPendentes: {
    id: string;
    fazendaId: string;
    pastoOrigemId: string;
    forrageiraCodigo: string | null;
    aeeFracao: number | null;
  }[];
  dePara: LigacaoDeId[];
  foraDaImportacao: { retirosSemFazenda: number; pastosSemRetiro: number };
};

export function areaOficialDoPasto(totalAreaHa: number | null): number | null;
export function aeeFracaoDoPercentual(effectiveAreaPct: number | null): number | null;
export function forrageiraSugeridaDoPasto(
  pasto: Pick<PastoDeOrigem, 'especieTexto' | 'especieCodigo' | 'tipoTexto' | 'tipoCodigo'>,
): string | null;
export function planejarImportacaoDaEstrutura(entrada: EntradaDoPlano): PlanoDaEstrutura;
