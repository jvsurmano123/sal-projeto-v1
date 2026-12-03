import type { FalhaDeConexao, ResultadoDoEnvio, ServidorDoCampo } from '@central/aplicacao';
import {
  esquemaDeRespostaDaFuncao,
  esquemaDoPacoteDoCampo,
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

async function registrar(
  cliente: ClienteSupabase,
  aparelhoId: () => string,
  { fazendaId, lancamentos }: Remessa,
): Promise<Resultado<ReadonlyArray<ResultadoDoEnvio>, FalhaDeConexao>> {
  const corpo = { fazendaId, aparelhoId: aparelhoId(), eventos: lancamentos };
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

export function criarServidorDoCampoSupabase(cliente: ClienteSupabase, aparelhoId: () => string): ServidorDoCampo {
  return {
    lerPacote: async (fazendaId) => {
      const { data, error, status } = await cliente.rpc('pacote_do_campo', { p_fazenda_id: fazendaId });
      if (error !== null) return falha(falhaDaConsulta(status));
      const lido = esquemaDoPacoteDoCampo.safeParse(data);
      return lido.success ? sucesso(lido.data) : falha({ codigo: 'falha_no_servidor' });
    },
    registrar: (fazendaId, lancamentos) => registrar(cliente, aparelhoId, { fazendaId, lancamentos }),
  };
}
