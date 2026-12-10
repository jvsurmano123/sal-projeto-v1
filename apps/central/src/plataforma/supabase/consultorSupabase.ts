import type { EnvioDaGestao, Relogio } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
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

export function criarComandosDoConsultorSupabase(cliente: ClienteSupabase): ComandosDoConsultor {
  return {
    enviarDespesa: (pedido) => enviarParaFuncao(cliente, 'registrar-despesa', pedido),
    enviarClienteNovo: (pedido) => enviarParaFuncao(cliente, 'cadastrar-cliente', pedido),
    enviarImplantacao: (pedido) => enviarParaFuncao(cliente, 'implantar-fazenda', pedido),
    enviarPasto: (pedido) => enviarPasto(cliente, pedido),
    marcarAvisosComoLidos: (ids) => marcarComoLidos(cliente, ids),
    concluirArtigoDaTrilha: (artigo) => concluirArtigoSupabase(cliente, artigo),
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
