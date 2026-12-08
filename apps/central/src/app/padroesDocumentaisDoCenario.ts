import type { Relogio } from '@central/aplicacao';
import { criarPadroesDocumentaisEmMemoria, padroesDocumentaisNaVersao1 } from '@central/aplicacao/testes';
import type { PapelNaEquipeMaxima } from '@central/dominio';
import type { PadroesEmMemoria } from './composicaoDeExemplo';

type Pedido = {
  readonly padroes: PadroesEmMemoria | undefined;
  readonly papeis: ReadonlyArray<PapelNaEquipeMaxima>;
  readonly usuarioId: string;
  readonly relogio: Relogio;
};

export function padroesDocumentaisDoCenario(pedido: Pedido): PadroesEmMemoria {
  if (pedido.padroes !== undefined) return pedido.padroes;
  return criarPadroesDocumentaisEmMemoria({
    autor: { id: pedido.usuarioId, vinculos: [], equipeMaxima: pedido.papeis },
    relogio: pedido.relogio,
    iniciais: padroesDocumentaisNaVersao1(),
  });
}
