import type { Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao, type FalhaDoComando } from '../nucleo/chamarFuncao.ts';

type Comando<Pedido> = (pedido: Pedido) => Promise<Resultado<unknown, FalhaDoComando>>;

type NaFazenda = { readonly fazendaId: string };

type PedidoDaProjecao = NaFazenda & {
  readonly ano: number;
  readonly revisao: number;
  readonly conteudo: Readonly<Record<string, unknown>>;
};

type PedidoDaDieta = NaFazenda & { readonly conteudo: Readonly<Record<string, unknown>> };

type PedidoDoGiro = NaFazenda & { readonly giro: Readonly<Record<string, unknown>> };

type PedidoDoNovoInsumo = NaFazenda & { readonly codigo: string };

type PedidoDoPrecoDaEntrada = NaFazenda & { readonly entradaEventoId: string; readonly precoKg: number };

const ESTOQUE_DA_FAZENDA = 'gerir-estoque-da-fazenda';

export function criarComandosDaPaginaDoCliente(cliente: ClienteSupabase) {
  const gravarProjecao = ({ fazendaId, ano, revisao, conteudo }: PedidoDaProjecao, acao: 'rascunho' | 'publicar') =>
    chamarFuncao(cliente, 'salvar-documento-do-cliente', {
      acao,
      tipo: 'projecao_rebanho',
      fazendaId,
      ano,
      revisao,
      entrada: conteudo,
    });
  const salvarProjecaoRebanho: Comando<PedidoDaProjecao> = (pedido) => gravarProjecao(pedido, 'rascunho');
  const publicarProjecaoRebanho: Comando<PedidoDaProjecao> = (pedido) => gravarProjecao(pedido, 'publicar');
  const salvarDietaPlanejada: Comando<PedidoDaDieta> = ({ fazendaId, conteudo }) =>
    chamarFuncao(cliente, 'guardar-dieta-planejada', { fazendaId, conteudo });
  const salvarGiroDeConfinamento: Comando<PedidoDoGiro> = ({ fazendaId, giro }) =>
    chamarFuncao(cliente, 'guardar-giro-de-confinamento', { fazendaId, giro });
  const cadastrarInsumoDoCatalogo: Comando<PedidoDoNovoInsumo> = ({ fazendaId, codigo }) =>
    chamarFuncao(cliente, ESTOQUE_DA_FAZENDA, { acao: 'novo_insumo', fazendaId, codigo });
  const informarPrecoDaEntrada: Comando<PedidoDoPrecoDaEntrada> = ({ fazendaId, entradaEventoId, precoKg }) =>
    chamarFuncao(cliente, ESTOQUE_DA_FAZENDA, { acao: 'preco_da_entrada', fazendaId, entradaEventoId, precoKg });
  return {
    salvarProjecaoRebanho,
    publicarProjecaoRebanho,
    salvarDietaPlanejada,
    salvarGiroDeConfinamento,
    cadastrarInsumoDoCatalogo,
    informarPrecoDaEntrada,
  };
}
