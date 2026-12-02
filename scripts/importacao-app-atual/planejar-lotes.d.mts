import type { LigacaoDeId, PastoDeOrigem, RetiroDeOrigem } from './planejar-estrutura.mjs';

export declare const CATEGORIA_A_REVISAR: string;
export declare const IDADE_DE_REFERENCIA_EM_MESES: Record<string, number>;

export type Sexo = 'macho' | 'femea';

export type LoteDeOrigem = {
  id: string;
  fazendaOrigemId: string | null;
  pastoOrigemId: string | null;
  nome: string;
  cabecas: number | null;
  criadoEm: string;
  categoriaTexto: string | null;
  categoriaCodigo: string | null;
  sexo: string | null;
  pesoKg: number | string | null;
};

export type CategoriaDoPadrao = { id: string; sexo: Sexo | null; tecnica: boolean };

export type EntradaDosLotes = {
  origem: {
    lotes: LoteDeOrigem[];
    retiros: Pick<RetiroDeOrigem, 'id' | 'fazendaOrigemId'>[];
    pastos: Pick<PastoDeOrigem, 'id' | 'retiroOrigemId'>[];
  };
  destino: {
    ligacoes: LigacaoDeId[];
    categorias: Record<string, CategoriaDoPadrao>;
    ultimoCodigoPorFazenda: Record<string, number>;
    fusoPorFazenda: Record<string, string>;
    lotesComRevisao: string[];
  };
  autorId: string;
  gerarId: (chave: string) => string;
  agora: Date | string;
};

export type ComposicaoPlanejada = {
  id: string;
  fazendaId: string;
  loteId: string;
  categoriaId: string;
  sexo: Sexo | null;
  era: string;
  eraEstimada: true;
  cabecas: number;
  pesoMedioKg: number | null;
  pesoData: string | null;
  pesoEstimado: boolean;
};

export type EventoLoteCriado = {
  id: string;
  fazendaId: string;
  diaFato: string;
  registradoEm: string;
  autorId: string;
  payload: {
    codigo: string;
    nome: string;
    local_tipo: 'pasto';
    local_id: string;
    composicao: {
      categoria_id: string;
      sexo: Sexo | null;
      era: string;
      era_estimada: true;
      cabecas: number;
      peso_medio_kg: number | null;
      peso_data: string | null;
      peso_estimado: boolean;
      peso_origem: 'app_atual' | null;
    }[];
    origem: { sistema: 'app_atual'; tabela: 'lots'; id: string };
  };
};

export type RevisaoDeLotePendente = {
  id: string;
  fazendaId: string;
  loteOrigemId: string;
  motivo: 'categoria' | 'sem_local';
  textoOrigem: string | null;
  categoriaCodigo: string | null;
  sexo: Sexo | null;
  cabecas: number;
};

export type PlanoDosLotes = {
  eventos: EventoLoteCriado[];
  lotes: { id: string; fazendaId: string; codigo: string; nome: string; localId: string; eventoId: string }[];
  composicoes: ComposicaoPlanejada[];
  revisoesDeLote: RevisaoDeLotePendente[];
  dePara: LigacaoDeId[];
  foraDaImportacao: { lotesSemFazenda: number; lotesSemPasto: number; cabecasSemPasto: number };
};

export function diaDaFazenda(instante: Date | string, fuso: string): string;
export function eraEstimada(hoje: string, codigoDaCategoria: string): string;
export function pesoImportado(averageWeightKg: number | string | null): number | null;
export function sexoDaComposicao(sexoDaOrigem: string | null, sexoDaCategoria: Sexo | null): Sexo | null;
export function codigoDoLote(numero: number): string;
export function planejarImportacaoDosLotes(entrada: EntradaDosLotes): PlanoDosLotes;
