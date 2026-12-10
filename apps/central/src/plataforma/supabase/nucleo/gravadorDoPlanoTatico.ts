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
    entradas: pedido.entradas.map((entrada) => ({
      id: entrada.id,
      categoriaId: entrada.categoriaId,
      sistemaId: entrada.sistemaId,
      data: entrada.data,
      cabecas: entrada.cabecas,
      dias: entrada.dias,
      situacao: entrada.situacao,
      cabecasReais: entrada.cabecasReais,
      pesoMedioKg: entrada.pesoMedioKg ?? null,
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
