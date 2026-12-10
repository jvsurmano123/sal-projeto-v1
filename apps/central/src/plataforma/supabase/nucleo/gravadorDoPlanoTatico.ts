import type {
  GravadorDoPlanoTatico,
  PedidoDePublicarPlanoTatico,
  PedidoDoRascunhoDoPlanoTatico,
} from '@central/aplicacao';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao } from './chamarFuncao.ts';

export function criarGravadorDoPlanoTatico(cliente: ClienteSupabase): GravadorDoPlanoTatico {
  const conteudo = (pedido: PedidoDoRascunhoDoPlanoTatico) => ({
    fazendaId: pedido.fazendaId,
    ano: pedido.ano,
    revisao: pedido.revisao,
    periodo: pedido.periodo,
    capacidadeDoConfinamento: pedido.capacidadeDoConfinamento,
    sistemaDoConfinamento: pedido.sistemaDoConfinamento,
    sistemas: pedido.sistemas.map(({ id, nome, diasPadrao, capacidade, ativo }) => ({
      id,
      nome,
      diasPadrao,
      capacidade,
      ativo: ativo === 'sim',
    })),
    entradas: pedido.entradas.map(({ id, categoriaId, sistemaId, data, cabecas, dias, situacao, cabecasReais }) => ({
      id,
      categoriaId,
      sistemaId,
      data,
      cabecas,
      dias,
      situacao,
      cabecasReais,
    })),
    meses: [],
  });
  return {
    salvarRascunho: (pedido) =>
      chamarFuncao(cliente, 'guardar-plano-tatico', { ...conteudo(pedido), acao: 'rascunho' }),
    publicar: (pedido: PedidoDePublicarPlanoTatico) =>
      chamarFuncao(cliente, 'guardar-plano-tatico', { ...conteudo(pedido), acao: 'publicar' }),
  };
}
