export type ContagemDaEstrutura = { tabela: 'fazendas' | 'retiros' | 'pastos'; origem: number; importados: number };

export type CabecasDaFazenda = { fazendaId: string; origem: number; importadas: number; emRevisaoSemPasto: number };

export type CabecasDoLote = {
  fazendaId: string;
  codigo: string;
  nome: string;
  origem: number | null;
  composicao: number | null;
  evento: number | null;
};

export type ExecucaoConferida = {
  importados: Record<string, number> | null;
  criados: Record<string, number> | null;
  cabecas: Record<string, number> | null;
};

export type FazendaConferida = {
  id: string;
  nome: string;
  pesoDoSacoKg: number | null;
  retiros: number;
  pastos: number;
  lotes: number;
  cabecas: number;
  suplementos: number;
  suplementosSemEmbalagem: number;
  insumos: number;
  lotesArquivados: number;
};

export type LoteSemCategoria = {
  fazendaId: string;
  codigo: string;
  nome: string;
  cabecas: number;
  categoriaNoAppAtual: string | null;
};

export type LoteSemPasto = { fazendaId: string; nome: string; cabecas: number };

export type PastoSemForrageira = {
  fazendaId: string;
  nome: string;
  retiro: string;
  capimNoAppAtual: string | null;
  forrageiraSugerida: string | null;
  temAee: boolean;
};

export type ItemDaFazenda = { fazendaId: string; nome: string };

export type ConsultoresEmRevisao = { fazendaId: string | null; motivo: string; total: number };

export type LeituraDaConferencia = {
  estrutura: ContagemDaEstrutura[];
  cabecasPorFazenda: CabecasDaFazenda[];
  lotes: CabecasDoLote[];
  integridade: { lotesAtivosSemComposicao: number; registrosSemFazenda: number; eventosNoFuturo: number };
  execucoes: ExecucaoConferida[];
  foraDaImportacao: Record<string, number>;
  fazendas: FazendaConferida[];
  lotesSemCategoria: LoteSemCategoria[];
  lotesSemPasto: LoteSemPasto[];
  pastosSemForrageira: PastoSemForrageira[];
  insumosSemCusto: ItemDaFazenda[];
  suplementosSemTipo: ItemDaFazenda[];
  consultoresEmRevisao: ConsultoresEmRevisao[];
};

export type CodigoDaConferencia = 'C1' | 'C2' | 'C3' | 'C9' | 'C10';

export type Conferencia = {
  codigo: CodigoDaConferencia;
  nome: string;
  ok: boolean;
  detalhe: string;
  divergencias: string[];
};

export function consultaDaConferencia(): string;
export function conferirImportacao(lido: LeituraDaConferencia): Conferencia[];
