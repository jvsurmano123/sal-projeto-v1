import type { EfeitosDoLancamento, LancamentoDoCampo, Resultado, SituacaoDoEvento } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { Leitura } from '../compartilhado/portas.ts';

export type SituacaoDaSugestao = 'aberta' | 'sugerida' | 'descartada' | 'aceita' | 'recusada';

export type SugestaoParaDecidir = {
  readonly id: string;
  readonly fazendaId: string;
  readonly regra: string;
  readonly situacao: SituacaoDaSugestao;
  readonly sacosSugeridos: number | null;
  readonly sacosVigentes: number | null;
  readonly lancamento: LancamentoDoCampo | null;
  readonly situacaoDoLancamento: SituacaoDoEvento | null;
};

export type DecisaoDaSugestaoNoBanco = {
  readonly fazendaId: string;
  readonly sugestaoId: string;
  readonly decisao: 'aceita' | 'recusada';
  readonly motivo: string | null;
  readonly autorId: string;
  readonly correcaoId: string;
  readonly efeitos: EfeitosDoLancamento | null;
  readonly agregados: ReadonlyArray<string>;
  readonly sequencia: number;
  readonly decididoEm: string;
};

export type SugestaoGravada = { readonly id: string; readonly versao: number };

export type FalhaDaGravacaoDaSugestao =
  | FalhaDeConexao
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'sugestao_recusada_pelo_banco' }
  | { readonly codigo: 'sugestao_ja_aberta' }
  | { readonly codigo: 'sugestao_ja_decidida' };

export type EnvioDoConsultorNoBanco = {
  readonly fazendaId: string;
  readonly sugestaoId: string | null;
  readonly eventoId: string | null;
  readonly sacos: number | null;
  readonly motivo: string | null;
  readonly autorId: string;
};

export type DescarteNoBanco = {
  readonly fazendaId: string;
  readonly sugestaoId: string;
  readonly motivo: string;
  readonly autorId: string;
};

export type MarcaDeSuspeita = {
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly regra: 'fora_da_faixa' | 'salto_no_historico';
  readonly titulo: string;
  readonly descricao: string;
  readonly destaque: string;
  readonly sugestao: string;
};

export type MarcadorDeSuspeitas = {
  readonly marcar: (marca: MarcaDeSuspeita) => Promise<Resultado<boolean, FalhaDeConexao>>;
};

export type RepositorioDasSugestoes = MarcadorDeSuspeitas & {
  readonly lerParaDecidir: (fazendaId: string, sugestaoId: string) => Leitura<SugestaoParaDecidir | null>;
  readonly decidir: (
    decisao: DecisaoDaSugestaoNoBanco,
  ) => Promise<Resultado<SugestaoGravada | 'refazer', FalhaDaGravacaoDaSugestao>>;
  readonly enviarDoConsultor: (
    envio: EnvioDoConsultorNoBanco,
  ) => Promise<Resultado<SugestaoGravada, FalhaDaGravacaoDaSugestao>>;
  readonly descartar: (descarte: DescarteNoBanco) => Promise<Resultado<SugestaoGravada, FalhaDaGravacaoDaSugestao>>;
};
