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
  return { salvarProjecaoRebanho, publicarProjecaoRebanho, salvarDietaPlanejada, salvarGiroDeConfinamento };
}
