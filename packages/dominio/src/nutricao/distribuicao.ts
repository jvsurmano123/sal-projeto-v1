import { ehDepoisDe, type DiaDaFazenda } from '../compartilhado/datas.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { SemPlano } from './instrucaoDeCocho.ts';
import type { Sacos, SemPesoDoSaco } from './sacos.ts';

export type LoteDaDistribuicao = { readonly id: string; readonly situacao: 'ativo' | 'encerrado' };

export type PedidoDeDistribuicao = {
  readonly diaDoFato: DiaDaFazenda;
  readonly hojeNaFazenda: DiaDaFazenda;
  readonly lote: LoteDaDistribuicao;
  readonly cochoId: string;
  readonly suplemento: string;
  readonly sacos: Sacos;
  readonly sacosDaInstrucao: Sacos | SemPesoDoSaco | SemPlano;
};

export type EventoDeDistribuicao = {
  readonly tipo: 'distribuicao';
  readonly payloadVersao: 1;
  readonly loteId: string;
  readonly cochoId: string;
  readonly suplemento: string;
  readonly sacos: Sacos;
  readonly sacosDaInstrucao: Sacos | SemPesoDoSaco | SemPlano;
};

export type ErroDaDistribuicao =
  | { readonly codigo: 'lote_encerrado'; readonly loteId: string }
  | {
      readonly codigo: 'dia_do_fato_no_futuro';
      readonly diaDoFato: DiaDaFazenda;
      readonly hojeNaFazenda: DiaDaFazenda;
    };

export function validarDistribuicao(pedido: PedidoDeDistribuicao): Resultado<EventoDeDistribuicao, ErroDaDistribuicao> {
  if (pedido.lote.situacao === 'encerrado') {
    return falha({ codigo: 'lote_encerrado', loteId: pedido.lote.id });
  }
  if (ehDepoisDe(pedido.diaDoFato, pedido.hojeNaFazenda)) {
    return falha({ codigo: 'dia_do_fato_no_futuro', diaDoFato: pedido.diaDoFato, hojeNaFazenda: pedido.hojeNaFazenda });
  }
  return sucesso({
    tipo: 'distribuicao',
    payloadVersao: 1,
    loteId: pedido.lote.id,
    cochoId: pedido.cochoId,
    suplemento: pedido.suplemento,
    sacos: pedido.sacos,
    sacosDaInstrucao: pedido.sacosDaInstrucao,
  });
}
