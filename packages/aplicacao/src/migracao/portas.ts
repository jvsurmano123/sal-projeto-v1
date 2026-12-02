import type { CategoriaAnimal, Fuso, Instante } from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';

export type SexoNoAppAtual = 'macho' | 'femea';

export type MotivoDaRevisaoDoLote = 'categoria' | 'sem_local';

export type RevisaoRegistrada = {
  readonly revisorNome: string;
  readonly revisadaEm: Instante;
};

export type LoteNoAppAtual = {
  readonly nome: string;
  readonly cabecas: number;
  readonly pesoMedioEmKg: number | undefined;
  readonly sexo: SexoNoAppAtual | undefined;
  readonly pastoNome: string | undefined;
  readonly suplementoNome: string | undefined;
};

export type LoteDaImportacao = {
  readonly loteId: string;
  readonly motivo: MotivoDaRevisaoDoLote;
  readonly noAppAtual: LoteNoAppAtual;
  readonly revisao: (RevisaoRegistrada & { readonly categoria: CategoriaAnimal }) | undefined;
};

export type PastoNoAppAtual = {
  readonly nome: string;
  readonly retiroNome: string;
  readonly areaFormadaEmHa: number;
  readonly fracaoDaAreaEfetiva: number | undefined;
  readonly capim: string | undefined;
};

export type PastoDaImportacao = {
  readonly pastoId: string;
  readonly noAppAtual: PastoNoAppAtual;
  readonly forrageiraSugeridaId: string | undefined;
  readonly revisao: (RevisaoRegistrada & { readonly forrageiraId: string }) | undefined;
};

export type ForrageiraDoCatalogo = {
  readonly id: string;
  readonly nome: string;
  readonly nomeCientifico: string;
};

export type RelatorioDaImportacao = {
  readonly fusoDaFazenda: Fuso;
  readonly totalDeLotes: number;
  readonly totalDePastos: number;
  readonly lotes: ReadonlyArray<LoteDaImportacao>;
  readonly pastos: ReadonlyArray<PastoDaImportacao>;
  readonly forrageiras: ReadonlyArray<ForrageiraDoCatalogo>;
  readonly conclusao: RevisaoRegistrada | undefined;
};

export type LeitorDaRevisaoDaImportacao = {
  readonly lerRevisaoDaImportacao: (fazendaId: string) => Leitura<RelatorioDaImportacao | null>;
};

export type PedidoDeConclusaoDaRevisao = {
  readonly fazendaId: string;
  readonly revisorId: string;
  readonly concluidaEm: Instante;
};

export type ConclusaoDaRevisao =
  | { readonly tipo: 'concluida'; readonly revisorId: string; readonly concluidaEm: Instante }
  | { readonly tipo: 'com_pendencias'; readonly faltam: number }
  | { readonly tipo: 'sem_importacao' };

export type RegistroDaConclusaoDaRevisao = {
  readonly concluirRevisao: (pedido: PedidoDeConclusaoDaRevisao) => Leitura<ConclusaoDaRevisao>;
};
