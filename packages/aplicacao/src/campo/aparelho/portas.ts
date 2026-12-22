import type {
  BlocoDoProcedimento,
  LancamentoDoCampo,
  LancamentoNaFila,
  PacoteDoCampo,
  Resultado,
  SituacaoNaFila,
  UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { Leitura } from '../../compartilhado/portas.ts';
import type { ErroNoEnvio, FotoPendente } from './fotoPendente.ts';

export type { ErroNoEnvio } from './fotoPendente.ts';

export type ItemDaFila = LancamentoNaFila & {
  readonly fazendaId: string;
  readonly ordem: number;
  readonly erro: ErroNoEnvio | null;
  readonly enviadoEm: string | null;
  readonly autorNome?: string | null;
  readonly recusadoEm?: string;
};

export type NovoItemDaFila = Omit<ItemDaFila, 'ordem'>;

export type PacoteNoAparelho = PacoteDoCampo & { readonly preparo?: unknown };

export type CofreDoCampo = {
  readonly lerPacote: (fazendaId: string) => Promise<PacoteNoAparelho | null>;
  readonly guardarPacote: (pacote: PacoteNoAparelho, aceitosAntes?: ReadonlyArray<string>) => Promise<void>;
  readonly lerFila: (fazendaId: string) => Promise<ReadonlyArray<ItemDaFila>>;
  readonly enfileirar: (item: NovoItemDaFila) => Promise<void>;
  readonly marcar: (marcacoes: ReadonlyArray<MarcacaoDoItem>) => Promise<void>;
  readonly marcarEnviados: (
    fazendaId: string,
    resultados: ReadonlyArray<ResultadoDoEnvio>,
    agora: string,
  ) => Promise<void>;
  readonly descartar: (id: string) => Promise<void>;
  readonly reabrir: (id: string, correcao?: CorrecaoDoItem) => Promise<void>;
  readonly substituir: (
    idAntigo: string,
    novo: NovoItemDaFila,
    fotoDoNovo: (foto: FotoPendente) => FotoPendente,
  ) => Promise<boolean>;
  readonly observar: (aoMudar: () => void) => () => void;
};

export function marcacaoDoResultado(resultado: ResultadoDoEnvio, respondidoEm: string): MarcacaoDoItem {
  const { id, situacao, erro } = resultado;
  return {
    id,
    situacao: situacao === 'nao_processado' ? 'aguardando_envio' : situacao,
    erro,
    enviadoEm: situacao === 'aceito' ? respondidoEm : null,
    ...(situacao === 'recusado' ? { recusadoEm: respondidoEm } : {}),
    de: 'aguardando_envio',
  };
}

export type CorrecaoDoItem = Pick<ItemDaFila, 'lancamento' | 'decisao'>;

export type MarcacaoDoItem = {
  readonly id: string;
  readonly situacao: SituacaoNaFila;
  readonly erro: ErroNoEnvio | null;
  readonly enviadoEm: string | null;
  readonly recusadoEm?: string;
  readonly de?: SituacaoNaFila;
};

export type ResultadoDoEnvio = {
  readonly id: string;
  readonly situacao: Exclude<SituacaoNaFila, 'aguardando_envio'> | 'nao_processado';
  readonly erro: ErroNoEnvio | null;
};

export type ComandoDeDecisaoNoServidor = {
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly decisao: 'aprovado' | 'rejeitado';
  readonly motivo: string | null;
  readonly alocacao?: ReadonlyArray<{ readonly pastoId: string; readonly cabecas: number }>;
};

export type SituacaoDecidida = 'aceito' | 'em_revisao' | 'aguardando_aprovacao' | 'rejeitado' | 'anulado';

export type GuiaDoCampo = {
  readonly id: string;
  readonly titulo: string;
  readonly referencia: string;
  readonly blocos: ReadonlyArray<BlocoDoProcedimento>;
  readonly exemplo: boolean;
};

export type LeitorDeGuias = { readonly lerGuias: () => Promise<ReadonlyArray<GuiaDoCampo>> };

export type ErroDaDecisaoNoServidor = FalhaDeConexao | { readonly codigo: string };

export type FichaDaBatidaDoCampo = {
  readonly fazendaId: string;
  readonly nomeDaFazenda: string;
  readonly dia: string;
  readonly suplemento: string;
  readonly formula: string;
  readonly sacos: number;
  readonly ingredientes: ReadonlyArray<{ readonly nome: string; readonly quilos: number }>;
  readonly observacao: string | null;
  readonly responsavel: string;
};

export type FichaDaBatidaGerada = { readonly nome: string; readonly pdfEmBase64: string };

export type SituacaoNoServidor = {
  readonly id: string;
  readonly situacao: Exclude<SituacaoNaFila, 'aguardando_envio' | 'recusado'>;
};

export type ServidorDoCampo = {
  readonly lerSituacoes: (fazendaId: string, ids: ReadonlyArray<string>) => Leitura<ReadonlyArray<SituacaoNoServidor>>;
  readonly lerPacote: (fazendaId: string, usuario?: UsuarioParaAutorizar) => Leitura<PacoteDoCampo>;
  readonly lerPreparo?: (fazendaId: string, usuario?: UsuarioParaAutorizar) => Promise<unknown>;
  readonly registrar: (
    fazendaId: string,
    lancamentos: ReadonlyArray<LancamentoDoCampo>,
  ) => Promise<Resultado<ReadonlyArray<ResultadoDoEnvio>, FalhaDeConexao>>;
  readonly decidir: (
    comando: ComandoDeDecisaoNoServidor,
  ) => Promise<Resultado<SituacaoDecidida, ErroDaDecisaoNoServidor>>;
  readonly fichaDaBatida: (
    ficha: FichaDaBatidaDoCampo,
  ) => Promise<Resultado<FichaDaBatidaGerada, ErroDaDecisaoNoServidor>>;
};
