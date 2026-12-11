import { falha, sucesso, type Resultado } from '@central/dominio';
import type {
  ErroDeExemplo,
  EventoParaAvaliar,
  ExemplosDaFazenda,
  LidoDaFazenda,
  PedidoDaNotaRapida,
  ResultadoDoComando,
} from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaRpc, gerarLinkDaEntrega } from '../linkDaEntregaSupabase.ts';
import { lerFuso } from './consultasDaFazenda.ts';
import { diaCurto, diaNoFuso } from './formatos.ts';

const TAMANHO_DO_DIA = 10;

function textoDe(valor: unknown, chave: string): string | undefined {
  const campo: unknown = typeof valor === 'object' && valor !== null ? Reflect.get(valor, chave) : undefined;
  return typeof campo === 'string' && campo.length > 0 ? campo : undefined;
}

function quandoNoFuso(quando: string, fuso: string): string {
  return quando.length === TAMANHO_DO_DIA ? diaCurto(quando) : diaCurto(diaNoFuso(quando, fuso));
}

export function eventosParaAvaliarDa(resposta: unknown, fuso: string): ReadonlyArray<EventoParaAvaliar> {
  if (!Array.isArray(resposta)) return [];
  return resposta.flatMap((linha: unknown) => {
    const tipo = textoDe(linha, 'tipo');
    const eventoId = textoDe(linha, 'eventoId');
    const titulo = textoDe(linha, 'titulo');
    const quando = textoDe(linha, 'quando');
    if ((tipo !== 'visita' && tipo !== 'entrega') || eventoId === undefined) return [];
    if (titulo === undefined || quando === undefined) return [];
    return [{ tipo, eventoId, titulo, quando: quandoNoFuso(quando, fuso) }];
  });
}

async function lerEventosParaAvaliar(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<LidoDaFazenda<ReadonlyArray<EventoParaAvaliar>>, ErroDeExemplo>> {
  const [fuso, resposta] = await Promise.all([
    lerFuso(cliente, fazendaId),
    cliente.rpc('eventos_para_avaliar', { p_fazenda_id: fazendaId }),
  ]);
  if (!fuso.ok) return fuso;
  if (resposta.error !== null) return falha(falhaDaRpc(resposta.error, resposta.status));
  const lido: LidoDaFazenda<ReadonlyArray<EventoParaAvaliar>> = {
    origem: 'banco',
    conteudo: eventosParaAvaliarDa(resposta.data, fuso.valor),
  };
  return sucesso(lido);
}

async function responderNotaRapida(cliente: ClienteSupabase, pedido: PedidoDaNotaRapida): ResultadoDoComando {
  const resposta = await cliente.rpc('responder_nota_rapida', {
    p_id: pedido.id,
    p_fazenda_id: pedido.fazendaId,
    p_evento_tipo: pedido.eventoTipo,
    p_evento_id: pedido.eventoId,
    ...(pedido.nota === null ? {} : { p_nota: pedido.nota }),
  });
  if (resposta.error !== null) return falha(falhaDaRpc(resposta.error, resposta.status));
  return sucesso('gravado');
}

export function avaliacaoELinkDaFazenda(
  cliente: ClienteSupabase,
  urlDoSupabase: string,
): Pick<ExemplosDaFazenda, 'lerEventosParaAvaliar' | 'responderNotaRapida' | 'gerarLinkDaEntrega'> {
  return {
    lerEventosParaAvaliar: (fazendaId) => lerEventosParaAvaliar(cliente, fazendaId),
    responderNotaRapida: (pedido) => responderNotaRapida(cliente, pedido),
    gerarLinkDaEntrega: (entregaId) => gerarLinkDaEntrega(cliente, urlDoSupabase, entregaId),
  };
}
