import type { LinhaDaBuscaNaCentral } from '@central/contratos';
import { sucesso, type Resultado } from '@central/dominio';
import type { ErroDeExemplo, LidoDaFazenda } from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import type {
  PaginaDaBuscaNaFazenda,
  PedidoDaBuscaNaFazenda,
  ResultadoDeBusca,
} from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import { buscarNaCentralSupabase } from '../buscaNaCentralSupabase.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';

function tipoDaFazenda(tipo: LinhaDaBuscaNaCentral['tipo']): ResultadoDeBusca['tipo'] | null {
  return tipo === 'lote' || tipo === 'pasto' || tipo === 'entrega' || tipo === 'documento' ? tipo : null;
}

export function resultadosDaBuscaNaFazenda(
  linhas: ReadonlyArray<LinhaDaBuscaNaCentral>,
  fazendaId: string,
): ReadonlyArray<ResultadoDeBusca> {
  return linhas.flatMap((linha) => {
    const tipo = tipoDaFazenda(linha.tipo);
    if (tipo === null || linha.fazendaId !== fazendaId) return [];
    return [{ id: `${tipo}:${linha.id}`, tipo, titulo: linha.titulo, contexto: linha.subtitulo }];
  });
}

export function criarLeitorDaBuscaDaFazenda(cliente: ClienteSupabase) {
  return async (
    pedido: PedidoDaBuscaNaFazenda,
  ): Promise<Resultado<LidoDaFazenda<PaginaDaBuscaNaFazenda>, ErroDeExemplo>> => {
    const lida = await buscarNaCentralSupabase(cliente, pedido);
    if (!lida.ok) return lida;
    return sucesso({
      origem: 'banco',
      conteudo: {
        resultados: resultadosDaBuscaNaFazenda(lida.valor.linhas, pedido.fazendaId),
        total: lida.valor.total,
      },
    });
  };
}
