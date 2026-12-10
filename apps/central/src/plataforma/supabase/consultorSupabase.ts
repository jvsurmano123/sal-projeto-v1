import type { EnvioDaGestao, FalhaDoPedidoDeGestao, PortaDoConviteDeAdmin, Relogio } from '@central/aplicacao';
import {
  esquemaDaFazendaAberta,
  esquemaDaPessoaSemEmailCriada,
  esquemaDeRespostaDaFuncao,
  esquemaDoConviteCriado,
  type EsquemaDeEntrada,
} from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ComandosDoConsultor, ConsultorReal } from '../../funcionalidades/consultor/portas.ts';
import { enviarParaFuncao, falhaDaChamada } from './canalDaGestaoSupabase.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { criarLeitoresDoConsultorSupabase } from './leitoresDoConsultorSupabase.ts';
import { diaDeHoje } from './leitorDaRegiaoSupabase.ts';
import { lerPrevisaoDeNucleoSupabase } from './previsaoDeNucleoSupabase.ts';
import { falhaDaConsulta } from './respostaDaLeitura.ts';
import { concluirArtigoSupabase, lerTrilhaSupabase } from './trilhaDoConsultorSupabase.ts';

async function enviarPasto(cliente: ClienteSupabase, pedido: Parameters<ComandosDoConsultor['enviarPasto']>[0]) {
  const { fazendaId, retiroId, nome, areaHa } = pedido.comando;
  const corpo = {
    modo: 'cadastrar',
    pastoId: pedido.id,
    fazendaId,
    retiroId,
    nome,
    areaFormada: areaHa,
    areaCalculadaHa: null,
    valeACalculada: false,
  };
  const chamada = await cliente.functions.invoke<unknown>('guardar-pasto', { body: corpo });
  return chamada.error === null ? sucesso(null) : falha(await falhaDaChamada(chamada.error));
}

async function marcarComoLidos(cliente: ClienteSupabase, ids: ReadonlyArray<string>): EnvioDaGestao {
  const resposta = await cliente.rpc('marcar_avisos_como_lidos', { p_ids: [...ids] });
  return resposta.error === null ? sucesso(null) : falha(falhaDaConsulta(resposta.status));
}

async function chamarFuncaoDoConsultor<T>(
  cliente: ClienteSupabase,
  chamada: { readonly funcao: string; readonly corpo: object },
  esquema: EsquemaDeEntrada<T>,
): Promise<Resultado<T, FalhaDoPedidoDeGestao>> {
  const resposta = await cliente.functions.invoke<unknown>(chamada.funcao, { body: chamada.corpo });
  if (resposta.error !== null) return falha(await falhaDaChamada(resposta.error));
  const lida = esquemaDeRespostaDaFuncao(esquema).safeParse(resposta.data);
  return lida.success && lida.data.ok ? sucesso(lida.data.dados) : falha({ codigo: 'falha_no_servidor' });
}

async function abrirFazenda(cliente: ClienteSupabase, pedido: { readonly chave: string; readonly fazendaId: string }) {
  const feito = await chamarFuncaoDoConsultor(
    cliente,
    { funcao: 'abrir-fazenda', corpo: pedido },
    esquemaDaFazendaAberta,
  );
  return feito.ok ? sucesso(null) : feito;
}

function criarConviteDeAdminSupabase(cliente: ClienteSupabase): PortaDoConviteDeAdmin {
  return {
    convidarPorEmail: async ({ id, fazendaId, nome, email }) => {
      const alvo = { tipo: 'fazenda', fazendaId, perfil: 'admin', retiros: [] };
      const corpo = { tipo: 'criar', id, nome, email, alvo };
      const feito = await chamarFuncaoDoConsultor(cliente, { funcao: 'gerir-convite', corpo }, esquemaDoConviteCriado);
      return feito.ok ? sucesso(null) : feito;
    },
    criarSemEmail: async (pedido) => {
      const corpo = { ...pedido, perfil: 'admin', retiros: [] };
      const feito = await chamarFuncaoDoConsultor(
        cliente,
        { funcao: 'criar-pessoa-sem-email', corpo },
        esquemaDaPessoaSemEmailCriada,
      );
      return feito.ok ? sucesso({ nomeDeUsuario: feito.valor.nomeDeUsuario, codigo: feito.valor.codigo }) : feito;
    },
  };
}

export function criarComandosDoConsultorSupabase(cliente: ClienteSupabase): ComandosDoConsultor {
  return {
    enviarDespesa: (pedido) => enviarParaFuncao(cliente, 'registrar-despesa', pedido),
    enviarClienteNovo: (pedido) => enviarParaFuncao(cliente, 'cadastrar-cliente', pedido),
    enviarImplantacao: (pedido) => enviarParaFuncao(cliente, 'implantar-fazenda', pedido),
    enviarPasto: (pedido) => enviarPasto(cliente, pedido),
    marcarAvisosComoLidos: (ids) => marcarComoLidos(cliente, ids),
    concluirArtigoDaTrilha: (artigo) => concluirArtigoSupabase(cliente, artigo),
    abrirFazenda: (pedido) => abrirFazenda(cliente, pedido),
    conviteDeAdmin: criarConviteDeAdminSupabase(cliente),
  };
}

export function criarConsultorSupabase(cliente: ClienteSupabase, relogio: Relogio): ConsultorReal {
  return {
    leitores: {
      ...criarLeitoresDoConsultorSupabase(cliente, relogio),
      lerTrilha: () => lerTrilhaSupabase(cliente, diaDeHoje(relogio)),
      lerPrevisaoDeNucleo: () => lerPrevisaoDeNucleoSupabase(cliente, diaDeHoje(relogio)),
    },
    comandos: criarComandosDoConsultorSupabase(cliente),
  };
}
