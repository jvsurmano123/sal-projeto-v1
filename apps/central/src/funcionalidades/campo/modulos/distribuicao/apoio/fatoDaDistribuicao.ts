import type { FatoDoCampo, ParadaDaRota } from '@central/dominio';
import type { LocalDoLancamento } from './lerLocal.ts';
import { lerQuantidade } from './numeros.ts';

export type ValoresDoCocho = {
  readonly sacos: number | null;
  readonly cochoRuim: boolean;
  readonly tem: boolean;
  readonly antes: string;
  readonly colocou: string;
  readonly observacao: string;
};

export type ModoDaDistribuicao = 'hoje' | 'retroativo';

function inteiroOuZero(texto: string): number {
  const lido = lerQuantidade(texto);
  return lido === null ? 0 : Math.max(0, Math.trunc(lido));
}

export function fatoDaDistribuicao(
  parada: ParadaDaRota,
  valores: ValoresDoCocho,
  contexto: {
    readonly modo: ModoDaDistribuicao;
    readonly local: LocalDoLancamento | null;
    readonly corrigeLancamentoId?: string | undefined;
  },
): FatoDoCampo {
  const { instrucao } = parada;
  const observacao = valores.observacao.trim();
  return {
    tipo: 'distribuicao',
    payload: {
      cochoId: parada.cocho.id,
      loteId: parada.lote.id,
      suplementoId: parada.suplemento.id,
      sacos: valores.sacos ?? 0,
      instrucaoSacos: instrucao.tipo === 'sacos' ? instrucao.sacos : null,
      modo: contexto.modo,
      detalhes: {
        cochoRuim: valores.cochoRuim,
        reservatorio: valores.tem
          ? { sacosAntes: inteiroOuZero(valores.antes), sacosColocados: inteiroOuZero(valores.colocou) }
          : null,
        observacao: observacao === '' ? null : observacao,
        local: contexto.local,
      },
      ...(contexto.corrigeLancamentoId === undefined ? {} : { corrigeLancamentoId: contexto.corrigeLancamentoId }),
    },
  };
}
