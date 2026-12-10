import type {
  ComandoDeDecisaoNoServidor,
  ErroDaDecisaoNoServidor,
  FalhaDeConexao,
  FichaDaBatidaDoCampo,
  FichaDaBatidaGerada,
  ResultadoDoEnvio,
  ServidorDoCampo,
  SituacaoDecidida,
} from '@central/aplicacao';
import {
  esquemaDaFichaDaBatida,
  esquemaDeRespostaDaFuncao,
  esquemaDoLancamentoDecidido,
  esquemaDoPacoteDoCampo,
  esquemaDoPacoteDoConsultor,
  esquemaDosEventosRegistrados,
  type EventoRegistradoNaResposta,
} from '@central/contratos';
import { falha, sucesso, type LancamentoDoCampo, type Resultado } from '@central/dominio';
import { FunctionsFetchError } from '@supabase/supabase-js';
import type { ClienteSupabase } from '../supabase/clienteSupabase.ts';
import { falhaDaConsulta } from '../supabase/respostaDaLeitura.ts';

const FUNCAO = 'registrar-eventos';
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
  const chamada = await cliente.functions.invoke<unknown>(FUNCAO, { body: corpo });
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

export function criarServidorDoCampoSupabase(
  cliente: ClienteSupabase,
  aparelhoId: () => string,
  segredo: () => string,
): ServidorDoCampo {
  return {
    lerPacote: async (fazendaId, usuario) => {
      const { data, error, status } = await cliente.rpc('pacote_do_campo', { p_fazenda_id: fazendaId });
      if (error !== null) return falha(falhaDaConsulta(status));
      const lido = esquemaDoPacoteDoCampo.safeParse(data);
      if (!lido.success) return falha({ codigo: 'falha_no_servidor' });
      const daMaxima =
        usuario !== undefined &&
        usuario.equipeMaxima.length > 0 &&
        usuario.vinculos.some((vinculo) => vinculo.fazendaId === fazendaId);
      if (!daMaxima) return sucesso(lido.data);
      const consultor = await cliente.rpc('pacote_do_consultor', { p_fazenda_id: fazendaId });
      if (consultor.error !== null || consultor.data === null) return falha(falhaDaConsulta(status));
      const consultorLido = esquemaDoPacoteDoConsultor.safeParse(consultor.data);
      if (!consultorLido.success) return falha({ codigo: 'falha_no_servidor' });
      return sucesso({ ...lido.data, consultor: consultorLido.data });
    },
    registrar: (fazendaId, lancamentos) => registrar(cliente, { aparelhoId, segredo }, { fazendaId, lancamentos }),
    decidir: (comando) => decidir(cliente, comando),
    fichaDaBatida: (ficha) => fichaDaBatida(cliente, ficha),
  };
}
