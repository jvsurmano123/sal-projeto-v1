export type NivelDoLog = 'debug' | 'info' | 'aviso' | 'erro';

export type CamposDaRequisicao = {
  readonly funcao: string;
  readonly requisicaoId: string;
  readonly origem: string | null;
  readonly versaoApp: string | null;
  readonly aparelhoId: string | null;
};

export type IdsDoAcontecimento = {
  readonly usuarioId?: string;
  readonly fazendaId?: string;
  readonly eventoId?: string;
};

export type ExtrasDoLog = {
  readonly duracaoMs?: number;
  readonly status?: number;
  readonly erroTipo?: string;
};

export type LinhaDeLog = {
  readonly nivel: NivelDoLog;
  readonly mensagem: string;
  readonly funcao: string;
  readonly requisicao_id: string;
  readonly usuario_id: string | null;
  readonly fazenda_id: string | null;
  readonly evento_id: string | null;
  readonly origem: string | null;
  readonly versao_app: string | null;
  readonly aparelho_id: string | null;
  readonly duracao_ms: number | null;
  readonly status: number | null;
  readonly erro_tipo: string | null;
};

export type EscritorDeLog = (linha: LinhaDeLog) => void;

type Registrar = (mensagem: string, extras?: ExtrasDoLog) => void;

export type Registrador = {
  readonly depurar: Registrar;
  readonly informar: Registrar;
  readonly avisar: Registrar;
  readonly relatarErro: Registrar;
  readonly com: (ids: IdsDoAcontecimento) => Registrador;
};

type ContextoDoRegistrador = {
  readonly escrever: EscritorDeLog;
  readonly requisicao: CamposDaRequisicao;
  readonly ids: IdsDoAcontecimento;
};

export function criarRegistrador(escrever: EscritorDeLog, requisicao: CamposDaRequisicao): Registrador {
  return registradorDo({ escrever, requisicao, ids: {} });
}

function registradorDo(contexto: ContextoDoRegistrador): Registrador {
  const registrarNo =
    (nivel: NivelDoLog): Registrar =>
    (mensagem, extras = {}) => {
      contexto.escrever(montarLinha(contexto, { nivel, mensagem }, extras));
    };
  return {
    depurar: registrarNo('debug'),
    informar: registrarNo('info'),
    avisar: registrarNo('aviso'),
    relatarErro: registrarNo('erro'),
    com: (ids) => registradorDo({ ...contexto, ids: { ...contexto.ids, ...ids } }),
  };
}

function montarLinha(
  { requisicao, ids }: ContextoDoRegistrador,
  { nivel, mensagem }: Pick<LinhaDeLog, 'nivel' | 'mensagem'>,
  extras: ExtrasDoLog,
): LinhaDeLog {
  return {
    nivel,
    mensagem,
    funcao: requisicao.funcao,
    requisicao_id: requisicao.requisicaoId,
    usuario_id: ids.usuarioId ?? null,
    fazenda_id: ids.fazendaId ?? null,
    evento_id: ids.eventoId ?? null,
    origem: requisicao.origem,
    versao_app: requisicao.versaoApp,
    aparelho_id: requisicao.aparelhoId,
    duracao_ms: extras.duracaoMs ?? null,
    status: extras.status ?? null,
    erro_tipo: extras.erroTipo ?? null,
  };
}
