import type { EstoqueDoEscritorio } from '@central/aplicacao';
import type { FatoDoCampo, InsumoDoCampo } from '@central/dominio';
import { lerNumero } from './formatacao.ts';

export type ModoDoEstoque = 'entrada' | 'contagem' | 'ajuste';

export type ValoresDoDialogo = {
  readonly insumoId: string;
  readonly embalagemId: string;
  readonly quantidade: string;
  readonly preco: string;
  readonly nota: string;
};

export type PedidoDoEstoque = { readonly fato: FatoDoCampo; readonly precoKg: number | null };

export const MOTIVO_DA_CONTAGEM = 'Contagem do depósito';

const MILESIMOS = 1000;

export function embalagensDoInsumo(estoque: EstoqueDoEscritorio, insumoId: string) {
  return estoque.embalagens.filter((embalagem) => embalagem.insumoId === insumoId);
}

export function diferencaDaContagem(insumo: InsumoDoCampo, quantidade: string): number | null {
  const contado = lerNumero(quantidade);
  return contado === null || contado < 0 ? null : Math.round((contado - insumo.quilos) * MILESIMOS) / MILESIMOS;
}

function precoInformado(texto: string): number | null | 'invalido' {
  if (texto.trim() === '') return null;
  const preco = lerNumero(texto);
  return preco === null || preco <= 0 ? 'invalido' : preco;
}

function faltaNaEntrada(valores: ValoresDoDialogo): string | null {
  const quantidade = lerNumero(valores.quantidade);
  if (quantidade === null || quantidade <= 0) return 'Informe a quantidade';
  return precoInformado(valores.preco) === 'invalido' ? 'Informe um preço maior que zero' : null;
}

export function oQueFalta(
  modo: ModoDoEstoque,
  valores: ValoresDoDialogo,
  insumo: InsumoDoCampo | undefined,
): string | null {
  if (insumo === undefined) return 'Escolha o insumo';
  if (modo === 'entrada') return faltaNaEntrada(valores);
  if (diferencaDaContagem(insumo, valores.quantidade) === null) return 'Informe o saldo contado';
  return modo === 'ajuste' && valores.nota.trim() === '' ? 'Escreva o motivo' : null;
}

function fatoDaEntrada(valores: ValoresDoDialogo, insumo: InsumoDoCampo): FatoDoCampo {
  const nota = valores.nota.trim();
  return {
    tipo: 'estoque_entrada',
    payload: {
      insumoId: insumo.id,
      embalagemId: valores.embalagemId === '' ? null : valores.embalagemId,
      embalagens: lerNumero(valores.quantidade) ?? 0,
      observacao: nota === '' ? null : nota,
    },
  };
}

function fatoDoAjuste(modo: ModoDoEstoque, valores: ValoresDoDialogo, insumo: InsumoDoCampo): FatoDoCampo {
  return {
    tipo: 'estoque_ajuste',
    payload: {
      insumoId: insumo.id,
      quilosContados: lerNumero(valores.quantidade) ?? 0,
      saldoNaContagem: insumo.quilos,
      motivo: modo === 'contagem' ? MOTIVO_DA_CONTAGEM : valores.nota.trim(),
    },
  };
}

export function pedidoDoDialogo(
  modo: ModoDoEstoque,
  valores: ValoresDoDialogo,
  insumo: InsumoDoCampo,
): PedidoDoEstoque {
  if (modo !== 'entrada') return { fato: fatoDoAjuste(modo, valores, insumo), precoKg: null };
  const preco = precoInformado(valores.preco);
  return { fato: fatoDaEntrada(valores, insumo), precoKg: preco === 'invalido' ? null : preco };
}
