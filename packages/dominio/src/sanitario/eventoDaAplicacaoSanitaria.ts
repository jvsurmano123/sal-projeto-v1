import type { Cabecas } from '../compartilhado/cabecas.ts';
import { ehDepoisDe, paraDiaDaFazenda, type DiaDaFazenda, type Fuso, type Instante } from '../compartilhado/datas.ts';
import type { IdDeEvento } from '../compartilhado/ids.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { VERSAO_REGRA_DO_SANITARIO_DO_MES, type AplicacaoRegistrada } from './aplicacoesDoMes.ts';

export type EventoDeAplicacaoSanitaria = {
  readonly id: IdDeEvento;
  readonly tipo: 'aplicacao_sanitaria';
  readonly payloadVersao: 1;
  readonly regraVersao: typeof VERSAO_REGRA_DO_SANITARIO_DO_MES;
  readonly fazendaId: string;
  readonly diaFato: DiaDaFazenda;
  readonly registradoEm: Instante;
  readonly versoesConhecidas: { readonly lote: Readonly<Record<string, number>> };
  readonly payload: {
    readonly itemId: string;
    readonly loteId: string;
    readonly produtoId: string;
    readonly cabecas: Cabecas;
    readonly quantidadeDoProduto: number;
  };
};

export type DadosDaAplicacaoSanitaria = {
  readonly id: IdDeEvento;
  readonly agora: Instante;
  readonly fusoDaFazenda: Fuso;
  readonly fazendaId: string;
  readonly versaoDoLote: number;
  readonly registrada: AplicacaoRegistrada;
};

export type ErroDoEventoDeAplicacaoSanitaria = { readonly codigo: 'dia_no_futuro'; readonly diaFato: DiaDaFazenda };

export function criarEventoDeAplicacaoSanitaria(
  entrada: DadosDaAplicacaoSanitaria,
): Resultado<EventoDeAplicacaoSanitaria, ErroDoEventoDeAplicacaoSanitaria> {
  const { aplicacao, baixaDeEstoque } = entrada.registrada;
  if (ehDepoisDe(aplicacao.dia, paraDiaDaFazenda(entrada.agora, entrada.fusoDaFazenda))) {
    return falha({ codigo: 'dia_no_futuro', diaFato: aplicacao.dia });
  }
  return sucesso({
    id: entrada.id,
    tipo: 'aplicacao_sanitaria',
    payloadVersao: 1,
    regraVersao: VERSAO_REGRA_DO_SANITARIO_DO_MES,
    fazendaId: entrada.fazendaId,
    diaFato: aplicacao.dia,
    registradoEm: entrada.agora,
    versoesConhecidas: { lote: { [aplicacao.loteId]: entrada.versaoDoLote } },
    payload: {
      itemId: aplicacao.itemId,
      loteId: aplicacao.loteId,
      produtoId: aplicacao.produtoId,
      cabecas: aplicacao.cabecas,
      quantidadeDoProduto: baixaDeEstoque.quantidade,
    },
  });
}
