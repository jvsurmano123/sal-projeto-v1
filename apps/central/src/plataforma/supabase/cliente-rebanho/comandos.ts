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
  const salvarProjecaoRebanho: Comando<PedidoDaProjecao> = ({ fazendaId, ano, revisao, conteudo }) =>
    chamarFuncao(cliente, 'guardar-documento-do-cliente', {
      acao: 'salvar',
      tipo: 'projecao_rebanho',
      fazendaId,
      ano,
      revisao,
      conteudo,
    });
  const publicarProjecaoRebanho: Comando<PedidoDaProjecao> = ({ fazendaId, ano, revisao, conteudo }) =>
    chamarFuncao(cliente, 'guardar-documento-do-cliente', {
      acao: 'publicar',
      tipo: 'projecao_rebanho',
      fazendaId,
      ano,
      revisao,
      conteudo,
    });
  const salvarDietaPlanejada: Comando<PedidoDaDieta> = ({ fazendaId, conteudo }) =>
    chamarFuncao(cliente, 'guardar-dieta-planejada', { fazendaId, conteudo });
  const salvarGiroDeConfinamento: Comando<PedidoDoGiro> = ({ fazendaId, giro }) =>
    chamarFuncao(cliente, 'guardar-giro-de-confinamento', { fazendaId, giro });
  return { salvarProjecaoRebanho, publicarProjecaoRebanho, salvarDietaPlanejada, salvarGiroDeConfinamento };
}
