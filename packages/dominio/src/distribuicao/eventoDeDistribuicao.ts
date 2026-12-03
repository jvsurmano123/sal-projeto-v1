import { sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  validarDistribuicao,
  type ErroDaDistribuicao,
  type EventoDeDistribuicao,
  type PedidoDeDistribuicao,
} from '../nutricao/distribuicao.ts';
import {
  criarDetalhesDoCocho,
  type DetalhesDoCocho,
  type DetalhesDoCochoInformados,
  type ErroDosDetalhesDoCocho,
} from './detalhesDoCocho.ts';
import type { ModoDoLancamento } from './diaDoLancamento.ts';

export const VERSAO_DO_PAYLOAD_DA_DISTRIBUICAO = 2;

export type EventoDeDistribuicaoVersao2 = Omit<EventoDeDistribuicao, 'payloadVersao'> & {
  readonly payloadVersao: typeof VERSAO_DO_PAYLOAD_DA_DISTRIBUICAO;
  readonly modo: ModoDoLancamento;
  readonly detalhes: DetalhesDoCocho;
};

export type PedidoDeDistribuicaoNoCocho = PedidoDeDistribuicao & {
  readonly modo: ModoDoLancamento;
  readonly detalhes: DetalhesDoCochoInformados;
};

export type ErroDaDistribuicaoNoCocho = ErroDaDistribuicao | ErroDosDetalhesDoCocho;

const SEM_DETALHES: DetalhesDoCocho = { problemas: [], observacao: null, local: null };

export function paraDistribuicaoVersao2(evento: EventoDeDistribuicao): EventoDeDistribuicaoVersao2 {
  return { ...evento, payloadVersao: VERSAO_DO_PAYLOAD_DA_DISTRIBUICAO, modo: 'hoje', detalhes: SEM_DETALHES };
}

export function validarDistribuicaoNoCocho(
  pedido: PedidoDeDistribuicaoNoCocho,
): Resultado<EventoDeDistribuicaoVersao2, ErroDaDistribuicaoNoCocho> {
  const versao1 = validarDistribuicao(pedido);
  if (!versao1.ok) return versao1;
  const detalhes = criarDetalhesDoCocho(pedido.detalhes);
  if (!detalhes.ok) return detalhes;
  return sucesso({ ...paraDistribuicaoVersao2(versao1.valor), modo: pedido.modo, detalhes: detalhes.valor });
}
