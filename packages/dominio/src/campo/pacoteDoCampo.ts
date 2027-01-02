import type { ConteudoDoRoteiroDeVisita } from '../padroes/padroesDocumentais.ts';
import type { PessoaDoCampo } from './pessoaDoCampo.ts';
import type { VedacaoPlanejadaDoCampo } from './tipoDaVedacaoPlanejada.ts';

export type SexoDoAnimal = 'macho' | 'femea';

export type LinhaDoLote = {
  readonly id: string;
  readonly categoriaId: string;
  readonly sexo: SexoDoAnimal;
  readonly era: string;
  readonly racaId: string | null;
  readonly racaFazendaId: string | null;
  readonly cabecas: number;
  readonly pesoMedioKg: number | null;
  readonly pesoDia: string | null;
  readonly pesoEstimado: boolean;
};

export type LoteDoCampo = {
  readonly id: string;
  readonly codigo: string | null;
  readonly nome: string;
  readonly pastoId: string | null;
  readonly ativo: boolean;
  readonly composicao: ReadonlyArray<LinhaDoLote>;
};

export type RetiroDoCampo = { readonly id: string; readonly nome: string };

export type CurralDoCampo = {
  readonly id: string;
  readonly nome: string;
  readonly retiroId: string;
  readonly sistemaDeTerminacaoId: string | null;
};

export type SistemaDeTerminacaoDoCampo = { readonly id: string; readonly nome: string };

export type CapatazDoCampo = { readonly usuarioId: string; readonly retiros: ReadonlyArray<string> };

export type PastoDoCampo = {
  readonly id: string;
  readonly nome: string;
  readonly retiroId: string;
  readonly areaHa: number | null;
};

export type VedacaoDoCampo = {
  readonly pastoId: string;
  readonly inicio: string;
  readonly fim: string;
  readonly motivo: string;
  readonly realizadoEm?: string | null | undefined;
};

export type CochoDoCampo = {
  readonly id: string;
  readonly nome: string;
  readonly pastoId: string;
  readonly principal: boolean;
};

export type CochoDoLote = {
  readonly loteId: string;
  readonly cochoId: string;
  readonly suplementoId: string;
  readonly categorias: ReadonlyArray<string>;
};

export type CategoriaDoCampo = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly sexo: SexoDoAnimal | null;
  readonly idadeMinima: number | null;
  readonly idadeMaxima: number | null;
  readonly ordem: number;
};

export type RacaDoCampo = { readonly id: string; readonly nome: string; readonly daFazenda: boolean };

export type CausaDeMorte = {
  readonly id: string;
  readonly nome: string;
  readonly grupo: string;
  readonly exigeDescricao: boolean;
};

export type SuplementoDoCampo = {
  readonly id: string;
  readonly nome: string;
  readonly tipo: string;
  readonly pesoDoSacoKg: number | null;
  readonly sacos: number | null;
};

export type FormulaDoCampo = {
  readonly id: string;
  readonly suplementoId: string;
  readonly numero: number;
  readonly vigenteDesde: string;
  readonly motivo: string;
  readonly ingredientes: ReadonlyArray<{ readonly insumoId: string; readonly inclusao: number }>;
};

export type CelulaDoPanNoCampo = {
  readonly categoriaId: string;
  readonly mes: number;
  readonly suplementoId: string | null;
  readonly semSuplementacao: boolean;
  readonly gCabDia: number | null;
};

export type InsumoDoCampo = {
  readonly id: string;
  readonly nome: string;
  readonly tipo: string;
  readonly quilos: number;
};

export type EmbalagemDoInsumo = {
  readonly id: string;
  readonly insumoId: string;
  readonly nome: string;
  readonly quilos: number;
};

export type CamadaDoCampo = {
  readonly id: string;
  readonly suplementoId: string;
  readonly formulaVersaoId: string;
  readonly batidaEventoId: string;
  readonly produzidaEm: string;
  readonly sacosProduzidos: number;
  readonly sacosRestantes: number;
};

export type ItemSanitarioDoCampo = {
  readonly id: string;
  readonly ano: number;
  readonly categoriaId: string;
  readonly mes: number;
  readonly produtoId: string;
  readonly dose: number;
  readonly unidade: string;
  readonly obrigatorio: boolean;
};

export type TratoDoCampo = {
  readonly operacaoId: string;
  readonly ano: number;
  readonly mes: number;
  readonly nome: string;
  readonly insumoId: string;
  readonly doseKgHa: number;
  readonly pastoId: string;
  readonly areaHa: number;
};

export type PluviometroDoCampo = { readonly id: string; readonly nome: string; readonly retiroId: string };

export type AcaoDoCampo = {
  readonly id: string;
  readonly retiroId?: string | null | undefined;
  readonly titulo: string;
  readonly detalhe: string | null;
  readonly area: string;
  readonly prioridade: 'alta' | 'media' | 'baixa';
  readonly prazo: string;
  readonly responsavelId: string;
  readonly origem: string;
  readonly situacao: 'aberta' | 'feita';
  readonly feitaEm: string | null;
  readonly validadaEm?: string | null | undefined;
  readonly motivo?: string | null | undefined;
};

export type SituacaoDoEvento = 'aceito' | 'em_revisao' | 'aguardando_aprovacao' | 'rejeitado' | 'anulado';

export type EventoDoPacote = {
  readonly id: string;
  readonly tipo: string;
  readonly diaFato: string;
  readonly registradoEm: string;
  readonly sincronizadoEm?: string | undefined;
  readonly autorId: string;
  readonly situacao: SituacaoDoEvento;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly motivo?: string | null | undefined;
  readonly corrigeEventoId?: string | null | undefined;
  readonly correcoes?: ReadonlyArray<string> | undefined;
};

export type VisitaDaAgendaDoConsultor = {
  readonly id: string;
  readonly dia: string;
  readonly hora: string;
  readonly objetivo: string;
  readonly situacao: 'agendada' | 'em_andamento' | 'concluida' | 'cancelada';
};

export type PacoteDoConsultor = {
  readonly roteiro: ConteudoDoRoteiroDeVisita;
  readonly agenda: ReadonlyArray<VisitaDaAgendaDoConsultor>;
  readonly acoes: ReadonlyArray<AcaoDoCampo>;
  readonly pessoas: ReadonlyArray<PessoaNaFazenda>;
};

export type PessoaNaFazenda = { readonly usuarioId: string; readonly nome: string; readonly papel: string };

export type PacoteDoCampo = {
  readonly fazendaId: string;
  readonly nome: string;
  readonly fuso: string;
  readonly geradoEm: string;
  readonly sequencia: number;
  readonly versoes: Readonly<Partial<Record<string, number>>>;
  readonly retiros: ReadonlyArray<RetiroDoCampo>;
  readonly pastos: ReadonlyArray<PastoDoCampo>;
  readonly currais: ReadonlyArray<CurralDoCampo>;
  readonly sistemasDeTerminacao: ReadonlyArray<SistemaDeTerminacaoDoCampo>;
  readonly capatazes: ReadonlyArray<CapatazDoCampo>;
  readonly vedacoes: ReadonlyArray<VedacaoDoCampo>;
  readonly vedacoesPlanejadas?: ReadonlyArray<VedacaoPlanejadaDoCampo> | undefined;
  readonly cochos: ReadonlyArray<CochoDoCampo>;
  readonly cochosDosLotes: ReadonlyArray<CochoDoLote>;
  readonly categorias: ReadonlyArray<CategoriaDoCampo>;
  readonly racas: ReadonlyArray<RacaDoCampo>;
  readonly causasDeMorte: ReadonlyArray<CausaDeMorte>;
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly suplementos: ReadonlyArray<SuplementoDoCampo>;
  readonly formulas: ReadonlyArray<FormulaDoCampo>;
  readonly pan: ReadonlyArray<CelulaDoPanNoCampo>;
  readonly insumos: ReadonlyArray<InsumoDoCampo>;
  readonly embalagens: ReadonlyArray<EmbalagemDoInsumo>;
  readonly camadas: ReadonlyArray<CamadaDoCampo>;
  readonly calendarioSanitario: ReadonlyArray<ItemSanitarioDoCampo>;
  readonly tratos: ReadonlyArray<TratoDoCampo>;
  readonly pluviometros: ReadonlyArray<PluviometroDoCampo>;
  readonly acoes: ReadonlyArray<AcaoDoCampo>;
  readonly eventos: ReadonlyArray<EventoDoPacote>;
  readonly consultor?: PacoteDoConsultor | undefined;
  readonly pessoas?: ReadonlyArray<PessoaDoCampo> | undefined;
};
