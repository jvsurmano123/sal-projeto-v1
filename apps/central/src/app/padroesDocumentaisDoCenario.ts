import type { Relogio } from '@central/aplicacao';
import {
  criarPadroesDocumentaisEmMemoria,
  padroesDocumentaisNaVersao1,
  type PadroesDocumentaisEmMemoria,
} from '@central/aplicacao/testes';
import type { PapelNaEquipeMaxima } from '@central/dominio';

type Pedido = {
  readonly padroes: PadroesDocumentaisEmMemoria | undefined;
  readonly papeis: ReadonlyArray<PapelNaEquipeMaxima>;
  readonly usuarioId: string;
  readonly relogio: Relogio;
};

export function padroesDocumentaisDoCenario(pedido: Pedido): PadroesDocumentaisEmMemoria {
  if (pedido.padroes !== undefined) return pedido.padroes;
  return criarPadroesDocumentaisEmMemoria({
    autor: { id: pedido.usuarioId, vinculos: [], equipeMaxima: pedido.papeis },
    relogio: pedido.relogio,
    iniciais: padroesDocumentaisNaVersao1(),
  });
}
