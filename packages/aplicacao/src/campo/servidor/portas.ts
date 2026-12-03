import type {
  EfeitosDoLancamento,
  LancamentoDoCampo,
  PacoteDoCampo,
  Resultado,
  SituacaoDoEvento,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Leitura } from '../../compartilhado/portas.ts';

export type DecisaoDoServidor = 'aceito' | 'em_revisao' | 'aguardando_aprovacao';

export type GravacaoDoLancamento = {
  readonly lancamento: LancamentoDoCampo;
  readonly autorId: string;
  readonly aparelhoId: string;
  readonly decisao: DecisaoDoServidor;
  readonly motivoDaRevisao: { readonly codigo: string; readonly campo?: string } | null;
  readonly agregados: ReadonlyArray<string>;
  readonly efeitos: EfeitosDoLancamento | null;
  readonly sequencia: number;
};

export type LancamentoGravado = {
  readonly situacao: SituacaoDoEvento;
  readonly repeticao: 'primeira_vez' | 'ja_gravado';
};

export type FalhaDaGravacaoDoLancamento = FalhaDeConexao | { readonly codigo: 'chave_reutilizada' };

export type LancamentoParaDecidir = {
  readonly lancamento: LancamentoDoCampo;
  readonly autorId: string;
  readonly situacao: SituacaoDoEvento;
};

export type DecisaoDoLancamento = {
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly decisorId: string;
  readonly decisao: 'aprovado' | 'rejeitado';
  readonly motivo: string | null;
  readonly agregados: ReadonlyArray<string>;
  readonly efeitos: EfeitosDoLancamento | null;
  readonly sequencia: number;
  readonly decididoEm: string;
};

export type RepositorioDosLancamentos = {
  readonly lerPacote: (fazendaId: string) => Leitura<PacoteDoCampo | null>;
  readonly gravar: (
    gravacao: GravacaoDoLancamento,
  ) => Promise<Resultado<LancamentoGravado | 'refazer', FalhaDaGravacaoDoLancamento>>;
  readonly lerParaDecidir: (fazendaId: string, eventoId: string) => Leitura<LancamentoParaDecidir | null>;
  readonly decidir: (decisao: DecisaoDoLancamento) => Promise<Resultado<SituacaoDoEvento | 'refazer', FalhaDeConexao>>;
};
