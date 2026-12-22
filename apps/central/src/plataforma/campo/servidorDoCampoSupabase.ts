import type {
  ComandoDeDecisaoNoServidor,
  ErroDaDecisaoNoServidor,
  FalhaDeConexao,
  FichaDaBatidaDoCampo,
  FichaDaBatidaGerada,
  ResultadoDoEnvio,
  ServidorDoCampo,
  SituacaoDecidida,
  SituacaoNoServidor,
} from '@central/aplicacao';
import {
  esquemaDaFichaDaBatida,
  esquemaDeRespostaDaFuncao,
  esquemaDoLancamentoDecidido,
  esquemaDoPacoteDoCampo,
  esquemaDoPacoteDoConsultor,
  esquemaDosEventosRegistrados,
  esquemaDoPreparoDaVisita,
  type EventoRegistradoNaResposta,
} from '@central/contratos';
import { falha, sucesso, type LancamentoDoCampo, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import { FunctionsFetchError } from '@supabase/supabase-js';
import type { ClienteSupabase } from '../supabase/clienteSupabase.ts';
import { falhaDaConsulta } from '../supabase/respostaDaLeitura.ts';

const FUNCAO = 'registrar-eventos';
const LIMITE_DO_ENVIO_EM_MS = 60_000;
const LIMITE_DO_PACOTE_EM_MS = 120_000;
const LIMITE_DO_PREPARO_EM_MS = 20_000;
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDosEventosRegistrados);

function resultadoDoEvento(
  enviados: ReadonlyArray<LancamentoDoCampo>,
  { posicao, id, situacao, erro }: EventoRegistradoNaResposta,
): ResultadoDoEnvio | null {
  const idDoEvento = id ?? enviados[posicao]?.id;
  return idDoEvento === undefined ? null : { id: idDoEvento, situacao, erro };
}

type Remessa = { readonly fazendaId: string; readonly lancamentos: ReadonlyArray<LancamentoDoCampo> };

type IdentidadeDoAparelho = {
  readonly aparelhoId: () => string;
  readonly segredo: () => string;
};

async function registrar(
  cliente: ClienteSupabase,
  { aparelhoId, segredo }: IdentidadeDoAparelho,
  { fazendaId, lancamentos }: Remessa,
): Promise<Resultado<ReadonlyArray<ResultadoDoEnvio>, FalhaDeConexao>> {
  const corpo = { fazendaId, aparelhoId: aparelhoId(), segredoDoAparelho: segredo(), eventos: lancamentos };
  const chamada = await cliente.functions.invoke<unknown>(FUNCAO, { body: corpo, timeout: LIMITE_DO_ENVIO_EM_MS });
  if (chamada.error !== null) {
    return falha(
      chamada.error instanceof FunctionsFetchError ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' },
    );
  }
  const lida = esquemaDaResposta.safeParse(chamada.data);
  if (!lida.success || !lida.data.ok) return falha({ codigo: 'falha_no_servidor' });
  return sucesso(
    lida.data.dados.resultados.flatMap((evento) => {
      const resultado = resultadoDoEvento(lancamentos, evento);
      return resultado === null ? [] : [resultado];
    }),
  );
}

const esquemaDaDecisao = esquemaDeRespostaDaFuncao(esquemaDoLancamentoDecidido);

async function decidir(
  cliente: ClienteSupabase,
  comando: ComandoDeDecisaoNoServidor,
): Promise<Resultado<SituacaoDecidida, ErroDaDecisaoNoServidor>> {
  const chamada = await cliente.functions.invoke<unknown>('decidir-lancamento', { body: comando });
  if (chamada.error !== null) {
    return falha(
      chamada.error instanceof FunctionsFetchError ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' },
    );
  }
  const lida = esquemaDaDecisao.safeParse(chamada.data);
  if (!lida.success) return falha({ codigo: 'falha_no_servidor' });
  if (!lida.data.ok) return falha({ codigo: lida.data.erros[0]?.codigo ?? 'falha_no_servidor' });
  return sucesso(lida.data.dados.situacao);
}

const esquemaDaFicha = esquemaDeRespostaDaFuncao(esquemaDaFichaDaBatida);

async function fichaDaBatida(
  cliente: ClienteSupabase,
  ficha: FichaDaBatidaDoCampo,
): Promise<Resultado<FichaDaBatidaGerada, ErroDaDecisaoNoServidor>> {
  const chamada = await cliente.functions.invoke<unknown>('ficha-da-batida', { body: ficha });
  if (chamada.error !== null) {
    return falha(
      chamada.error instanceof FunctionsFetchError ? { codigo: 'sem_conexao' } : { codigo: 'falha_no_servidor' },
    );
  }
  const lida = esquemaDaFicha.safeParse(chamada.data);
  if (!lida.success) return falha({ codigo: 'falha_no_servidor' });
  if (!lida.data.ok) return falha({ codigo: lida.data.erros[0]?.codigo ?? 'falha_no_servidor' });
  return sucesso(lida.data.dados);
}

export type RpcDoPacote = (
  nome: 'pacote_do_campo' | 'pacote_do_consultor' | 'preparo_da_visita',
  args: { readonly p_fazenda_id: string },
) => Promise<{ readonly data: unknown; readonly error: { readonly message: string } | null; readonly status: number }>;

function daMaximaNaFazenda(fazendaId: string, usuario: UsuarioParaAutorizar | undefined): boolean {
  if (usuario === undefined || usuario.equipeMaxima.length === 0) return false;
  return usuario.vinculos.some((vinculo) => vinculo.fazendaId === fazendaId);
}

export function criarLeitorDoPreparo(rpc: RpcDoPacote): NonNullable<ServidorDoCampo['lerPreparo']> {
  return async (fazendaId, usuario) => {
    if (!daMaximaNaFazenda(fazendaId, usuario)) return null;
    const preparo = await rpc('preparo_da_visita', { p_fazenda_id: fazendaId });
    if (preparo.error !== null) return null;
    return esquemaDoPreparoDaVisita.safeParse(preparo.data).success ? preparo.data : null;
  };
}

export function criarLeitorDePacote(rpc: RpcDoPacote): ServidorDoCampo['lerPacote'] {
  return async (fazendaId, usuario) => {
    const pacote = await rpc('pacote_do_campo', { p_fazenda_id: fazendaId });
    if (pacote.error !== null) return falha(falhaDaConsulta(pacote.status));
    const lido = esquemaDoPacoteDoCampo.safeParse(pacote.data);
    if (!lido.success) return falha({ codigo: 'falha_no_servidor' });
    if (!daMaximaNaFazenda(fazendaId, usuario)) return sucesso(lido.data);
    const consultor = await rpc('pacote_do_consultor', { p_fazenda_id: fazendaId });
    if (consultor.error !== null || consultor.data === null) return falha(falhaDaConsulta(consultor.status));
    const consultorLido = esquemaDoPacoteDoConsultor.safeParse(consultor.data);
    if (!consultorLido.success) return falha({ codigo: 'falha_no_servidor' });
    return sucesso({ ...lido.data, consultor: consultorLido.data });
  };
}

const SITUACOES_NO_SERVIDOR = ['aceito', 'em_revisao', 'aguardando_aprovacao', 'rejeitado', 'anulado'] as const;

export type LinhaDaSituacao = { readonly id: string; readonly situacao: string };

export function situacoesDasLinhas(linhas: ReadonlyArray<LinhaDaSituacao>): ReadonlyArray<SituacaoNoServidor> {
  return linhas.flatMap(({ id, situacao: lida }) => {
    const situacao = SITUACOES_NO_SERVIDOR.find((conhecida) => conhecida === lida);
    return situacao === undefined ? [] : [{ id, situacao }];
  });
}

const EVENTOS_POR_CONSULTA = 50;

function lerSituacoes(cliente: ClienteSupabase): ServidorDoCampo['lerSituacoes'] {
  return async (fazendaId, ids) => {
    const linhas: LinhaDaSituacao[] = [];
    for (let inicio = 0; inicio < ids.length; inicio += EVENTOS_POR_CONSULTA) {
      const lidas = await cliente
        .from('evento')
        .select('id, situacao')
        .eq('fazenda_id', fazendaId)
        .in('id', ids.slice(inicio, inicio + EVENTOS_POR_CONSULTA))
        .abortSignal(AbortSignal.timeout(LIMITE_DO_ENVIO_EM_MS));
      if (lidas.error !== null) return falha(falhaDaConsulta(lidas.status));
      linhas.push(...lidas.data);
    }
    return sucesso(situacoesDasLinhas(linhas));
  };
}

function rpcComPrazo(cliente: ClienteSupabase, prazoEmMs: number): RpcDoPacote {
  return async (nome, args) => {
    const resposta = await cliente.rpc(nome, args).abortSignal(AbortSignal.timeout(prazoEmMs));
    return { data: resposta.data, error: resposta.error, status: resposta.status };
  };
}

export function criarServidorDoCampoSupabase(
  cliente: ClienteSupabase,
  aparelhoId: () => string,
  segredo: () => string,
): ServidorDoCampo {
  return {
    lerPacote: criarLeitorDePacote(rpcComPrazo(cliente, LIMITE_DO_PACOTE_EM_MS)),
    lerPreparo: criarLeitorDoPreparo(rpcComPrazo(cliente, LIMITE_DO_PREPARO_EM_MS)),
    lerSituacoes: lerSituacoes(cliente),
    registrar: (fazendaId, lancamentos) => registrar(cliente, { aparelhoId, segredo }, { fazendaId, lancamentos }),
    decidir: (comando) => decidir(cliente, comando),
    fichaDaBatida: (ficha) => fichaDaBatida(cliente, ficha),
  };
}
