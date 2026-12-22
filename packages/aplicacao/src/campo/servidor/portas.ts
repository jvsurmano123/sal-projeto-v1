import type {
  EfeitosDoLancamento,
  LancamentoDoCampo,
  PacoteDoCampo,
  RecusaNaFazenda,
  Resultado,
  SituacaoDoEvento,
  UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Leitura } from '../../compartilhado/portas.ts';

export type DecisaoDoServidor = 'aceito' | 'em_revisao' | 'aguardando_aprovacao';

export type MotivoDaRevisao = {
  readonly codigo: string;
  readonly campo?: string;
  readonly motivo?: string;
  readonly autor_declarado?: string;
};

export type GravacaoDoLancamento = {
  readonly lancamento: LancamentoDoCampo;
  readonly autorId: string;
  readonly sessaoId: string;
  readonly aparelhoId: string;
  readonly segredoHash: string;
  readonly decisao: DecisaoDoServidor;
  readonly motivoDaRevisao: MotivoDaRevisao | null;
  readonly agregados: ReadonlyArray<string>;
  readonly efeitos: EfeitosDoLancamento | null;
  readonly sequencia: number;
};

export type LancamentoGravado = {
  readonly situacao: SituacaoDoEvento;
  readonly repeticao: 'primeira_vez' | 'ja_gravado';
  readonly causaDaRevisao?: { readonly codigo: string; readonly campo: string | null };
};

export type FalhaDaGravacaoDoLancamento =
  | FalhaDeConexao
  | { readonly codigo: 'chave_reutilizada' }
  | { readonly codigo: 'autor_fora_do_aparelho' }
  | { readonly codigo: 'autor_de_outra_fazenda' }
  | { readonly codigo: 'fora_da_janela_do_campo' }
  | { readonly codigo: 'lancamento_apos_desativacao' }
  | { readonly codigo: 'reenvio_invalido' };

export type ErroDeRegistrarLancamento =
  | RecusaNaFazenda
  | FalhaDaGravacaoDoLancamento
  | { readonly codigo: 'fazenda_nao_encontrada' }
  | { readonly codigo: 'lote_a_caminho' };

export type AutorDoCampo = {
  readonly usuario: UsuarioParaAutorizar;
  readonly ativo: boolean;
  readonly vinculosInativos: ReadonlyArray<string>;
  readonly vinculosInativosEm?: Readonly<Record<string, string>>;
};

export type ParDoAparelho = {
  readonly aparelhoId: string;
  readonly usuarioId: string;
  readonly fazendaId: string;
};

export type ParDoAparelhoGravado = {
  readonly registradoEm: string;
  readonly segredoHash: string;
};

export type RegistroDoAparelho = {
  readonly aparelhoId: string;
  readonly usuarioId: string;
  readonly segredoHash: string;
};

export type ComandoDeRegistrarLancamento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly aparelhoId: string;
  readonly segredoHash?: string | undefined;
  readonly lancamento: LancamentoDoCampo;
};

export type ComandoDeRegistrarLancamentos = {
  readonly usuario: UsuarioParaAutorizar;
  readonly aparelhoId: string;
  readonly segredoHash?: string | undefined;
  readonly lancamentos: ReadonlyArray<LancamentoDoCampo>;
  readonly aoFalhar?: ((erro: unknown) => void) | undefined;
};

export type ResultadoDeUmLancamento = Resultado<LancamentoGravado, ErroDeRegistrarLancamento>;

export type AutoresDoCampo = {
  readonly lerAutor: (usuarioId: string) => Leitura<AutorDoCampo | null>;
  readonly lerParDoAparelho: (par: ParDoAparelho) => Leitura<ParDoAparelhoGravado | null>;
  readonly registrarAparelho: (registro: RegistroDoAparelho) => Leitura<number>;
};

export type NegativaDaDecisao = {
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly decisorId: string;
  readonly codigo: string;
};

export type LancamentoParaDecidir = {
  readonly lancamento: LancamentoDoCampo;
  readonly autorId: string;
  readonly situacao: SituacaoDoEvento;
  readonly gravadoEm: string;
};

export type DecisaoDoLancamento = {
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly decisorId: string;
  readonly decisao: 'aprovado' | 'rejeitado' | 'ajustado';
  readonly motivo: string | null;
  readonly payloadAjustado?: unknown;
  readonly correcaoId?: string;
  readonly agregados: ReadonlyArray<string>;

  readonly efeitos: EfeitosDoLancamento | null;
  readonly sequencia: number;
  readonly decididoEm: string;
};

export type FalhaDaDecisaoNoBanco =
  FalhaDeConexao | { readonly codigo: 'sem_permissao' } | { readonly codigo: 'decisao_recusada_pelo_banco' };

export type RepositorioDosLancamentos = {
  readonly lerPacote: (fazendaId: string) => Leitura<PacoteDoCampo | null>;
  readonly gravar: (
    gravacao: GravacaoDoLancamento,
  ) => Promise<Resultado<LancamentoGravado | 'refazer', FalhaDaGravacaoDoLancamento>>;
  readonly lerParaDecidir: (fazendaId: string, eventoId: string) => Leitura<LancamentoParaDecidir | null>;
  readonly decidir: (
    decisao: DecisaoDoLancamento,
  ) => Promise<Resultado<SituacaoDoEvento | 'refazer', FalhaDaDecisaoNoBanco>>;
  readonly registrarNegativa: (negativa: NegativaDaDecisao) => Promise<Resultado<null, FalhaDeConexao>>;
};
