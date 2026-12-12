import type { DadosTecnicosDoChamado, Resultado, SituacaoDoChamado } from '@central/dominio';

export type FalhaDoChamado =
  | { readonly codigo: 'sem_conexao' | 'falha_no_servidor' | 'sem_permissao' | 'indisponivel' }
  | { readonly codigo: 'recusado'; readonly motivo: string };

export type CapturaDaTela = { readonly jpegBase64: string };

export type ChamadoDoUsuario = {
  readonly id: string;
  readonly situacao: SituacaoDoChamado;
  readonly descricao: string;
  readonly rota: string;
  readonly abertoEm: string;
  readonly resposta: string | null;
  readonly respondidoEm: string | null;
};

export type PedidoDoChamado = {
  readonly chave: string;
  readonly id: string;
  readonly rota: string;
  readonly descricao: string;
  readonly dadosTecnicos: DadosTecnicosDoChamado;
};

export type PedidoDaCaptura = { readonly id: string; readonly chamadoId: string; readonly jpegBase64: string };

type Envio = Promise<Resultado<null, FalhaDoChamado>>;

export type AparelhoDoChamado = {
  readonly capturarTela: () => Promise<CapturaDaTela | null>;
  readonly lerDadosTecnicos: () => DadosTecnicosDoChamado;
};

export type CanalDoChamado = {
  readonly abrir: (pedido: PedidoDoChamado) => Envio;
  readonly guardarCaptura: (pedido: PedidoDaCaptura) => Envio;
  readonly lerMeusChamados: () => Promise<Resultado<ReadonlyArray<ChamadoDoUsuario>, FalhaDoChamado>>;
};

export type PortasDoReportarProblema = {
  readonly aparelho: AparelhoDoChamado;
  readonly canal: CanalDoChamado;
  readonly novoId: () => string;
};

export type AdaptadoresDoReportarProblema = Omit<PortasDoReportarProblema, 'novoId'>;
