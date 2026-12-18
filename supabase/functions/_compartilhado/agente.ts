import type { RastreadorDeErros } from '@central/aplicacao';
import type { BuscarPeloAgente, ChamadaDoAgente, FazendaDoAgente, LinhaDaBuscaNaCentral } from '@central/contratos';
import type {
  ConsultaDaPessoaAtiva,
  ConsultaDoSegundoFator,
  LeitorDoUsuarioParaAutorizar,
  VerificadorDeSessao,
} from './autenticacao.ts';
import type { EscritorDeLog } from './log.ts';

export type VinculoDaSessaoDoAgente = (token: string) => Promise<boolean>;

export type DiarioDoAgente = (chamada: ChamadaDoAgente) => Promise<void>;

export type LeiturasDoAgente = {
  readonly minhasFazendas: (token: string) => Promise<ReadonlyArray<FazendaDoAgente>>;
  readonly buscar: (token: string, pedido: BuscarPeloAgente) => Promise<ReadonlyArray<LinhaDaBuscaNaCentral>>;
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
