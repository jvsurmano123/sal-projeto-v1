import type { RastreadorDeErros } from '@central/aplicacao';
import type {
  BuscarPeloAgente,
  ChamadaDoAgente,
  ChamarFuncaoDoBanco,
  ConsultarDados,
  FazendaDoAgente,
  LinhaDaBuscaNaCentral,
  OpenApiDoBanco,
} from '@central/contratos';
import type { Resultado } from '@central/dominio';
import type {
  ConsultaDaPessoaAtiva,
  ConsultaDoSegundoFator,
  LeitorDoUsuarioParaAutorizar,
  VerificadorDeSessao,
} from './autenticacao.ts';
import type { EscritorDeLog } from './log.ts';

export type VinculoDaSessaoDoAgente = (token: string) => Promise<boolean>;

export type DiarioDoAgente = (chamada: ChamadaDoAgente) => Promise<void>;

export type FalhaDoBanco = { readonly status: number; readonly mensagem: string };

export type RespostaDoBanco = Resultado<unknown, FalhaDoBanco>;

export type LeiturasDoAgente = {
  readonly minhasFazendas: (token: string) => Promise<ReadonlyArray<FazendaDoAgente>>;
  readonly buscar: (token: string, pedido: BuscarPeloAgente) => Promise<ReadonlyArray<LinhaDaBuscaNaCentral>>;
  readonly consultar: (token: string, pedido: ConsultarDados) => Promise<RespostaDoBanco>;
  readonly chamarFuncao: (token: string, pedido: ChamarFuncaoDoBanco) => Promise<RespostaDoBanco>;
  readonly lerOpenApi: () => Promise<OpenApiDoBanco>;
};

export type DependenciasDoAgente = {
  readonly urlDoSupabase: string;
  readonly verificarSessao: VerificadorDeSessao;
  readonly pessoaAtiva: ConsultaDaPessoaAtiva;
  readonly exigeSegundoFator: ConsultaDoSegundoFator;
  readonly vincularSessao: VinculoDaSessaoDoAgente;
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly registrarChamada: DiarioDoAgente;
  readonly escreverLog: EscritorDeLog;
  readonly rastrearErro: RastreadorDeErros;
  readonly agoraEmMs: () => number;
  readonly novoIdDeRequisicao: () => string;
  readonly gerarId: () => string;
};
