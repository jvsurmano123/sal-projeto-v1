import type { IdDeEvento } from '../compartilhado/ids.ts';
import type { ReaisPorKg } from '../compartilhado/dinheiro.ts';
import { sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { CabecalhoDoEvento } from '../livro-de-eventos/index.ts';
import type { EventoDeDistribuicao, Sacos } from '../nutricao/index.ts';
import {
  baixarProdutoPronto,
  PRODUTO_PRONTO_VAZIO,
  registrarBatida,
  type ErroDaBaixaDoProdutoPronto,
  type ErroDaBatida,
  type ProdutoPronto,
  type SaldosDosIngredientes,
  type VersaoDaFormula,
} from './batida.ts';
import { aprovarAjuste, type AjusteDeEstoque, type ErroDoAjuste } from './contagem.ts';
import {
  completarPreco,
  registrarBaixa,
  registrarEntrada,
  SALDO_VAZIO,
  type BaixaDeEstoque,
  type EntradaDeEstoque,
  type ErroDaBaixa,
  type ErroDaEntrada,
  type ErroDoPreco,
  type SaldoDoInsumo,
} from './saldoDoInsumo.ts';

export type FotoDoEstoque = {
  readonly insumos: SaldosDosIngredientes;
  readonly produtosProntos: Readonly<Partial<Record<string, ProdutoPronto>>>;
};

export type EventoDoEstoque =
  | {
      readonly tipo: 'entrada_de_estoque';
      readonly payloadVersao: 1;
      readonly insumoId: string;
      readonly entrada: EntradaDeEstoque;
    }
  | {
      readonly tipo: 'preco_completado';
      readonly payloadVersao: 1;
      readonly insumoId: string;
      readonly entradaId: IdDeEvento;
      readonly preco: ReaisPorKg;
    }
  | {
      readonly tipo: 'baixa_de_estoque';
      readonly payloadVersao: 1;
      readonly insumoId: string;
      readonly baixa: BaixaDeEstoque;
    }
  | {
      readonly tipo: 'ajuste_aprovado';
      readonly payloadVersao: 1;
      readonly insumoId: string;
      readonly ajuste: AjusteDeEstoque;
    }
  | {
      readonly tipo: 'batida';
      readonly payloadVersao: 1;
      readonly suplemento: string;
      readonly formula: VersaoDaFormula;
      readonly sacos: Sacos;
    }
  | EventoDeDistribuicao;

export type ErroDoEventoDoEstoque =
  ErroDaEntrada | ErroDoPreco | ErroDaBaixa | ErroDoAjuste | ErroDaBatida | ErroDaBaixaDoProdutoPronto;

export const FOTO_DO_ESTOQUE_VAZIA: FotoDoEstoque = { insumos: {}, produtosProntos: {} };

export function aplicarEventoDoEstoque(
  foto: FotoDoEstoque,
  evento: EventoDoEstoque,
  cabecalho: CabecalhoDoEvento,
): Resultado<FotoDoEstoque, ErroDoEventoDoEstoque> {
  switch (evento.tipo) {
    case 'entrada_de_estoque':
      return comInsumo(foto, evento.insumoId, registrarEntrada(saldoDe(foto, evento.insumoId), evento.entrada));
    case 'preco_completado':
      return comInsumo(
        foto,
        evento.insumoId,
        completarPreco(saldoDe(foto, evento.insumoId), evento.entradaId, evento.preco),
      );
    case 'baixa_de_estoque':
      return comInsumo(foto, evento.insumoId, registrarBaixa(saldoDe(foto, evento.insumoId), evento.baixa));
    case 'ajuste_aprovado':
      return comInsumo(foto, evento.insumoId, aprovarAjuste(saldoDe(foto, evento.insumoId), evento.ajuste));
    case 'batida':
      return aplicarBatida(foto, evento, cabecalho);
    case 'distribuicao':
      return aplicarDistribuicao(foto, evento);
  }
}

function saldoDe(foto: FotoDoEstoque, insumoId: string): SaldoDoInsumo {
  return foto.insumos[insumoId] ?? SALDO_VAZIO;
}

function produtoProntoDe(foto: FotoDoEstoque, suplemento: string): ProdutoPronto {
  return foto.produtosProntos[suplemento] ?? PRODUTO_PRONTO_VAZIO;
}

function comInsumo<E>(
  foto: FotoDoEstoque,
  insumoId: string,
  saldo: Resultado<SaldoDoInsumo, E>,
): Resultado<FotoDoEstoque, E> {
  if (!saldo.ok) {
    return saldo;
  }
  return sucesso({ ...foto, insumos: { ...foto.insumos, [insumoId]: saldo.valor } });
}

function aplicarBatida(
  foto: FotoDoEstoque,
  evento: Extract<EventoDoEstoque, { readonly tipo: 'batida' }>,
  cabecalho: CabecalhoDoEvento,
): Resultado<FotoDoEstoque, ErroDaBatida> {
  const batida = registrarBatida({
    ingredientes: foto.insumos,
    produtoPronto: produtoProntoDe(foto, evento.suplemento),
    versoes: [evento.formula],
    sacos: evento.sacos,
    dia: cabecalho.diaDoFato,
  });
  if (!batida.ok) {
    return batida;
  }
  return sucesso({
    insumos: batida.valor.ingredientes,
    produtosProntos: { ...foto.produtosProntos, [evento.suplemento]: batida.valor.produtoPronto },
  });
}

function aplicarDistribuicao(
  foto: FotoDoEstoque,
  evento: EventoDeDistribuicao,
): Resultado<FotoDoEstoque, ErroDaBaixaDoProdutoPronto> {
  const baixa = baixarProdutoPronto(produtoProntoDe(foto, evento.suplemento), evento.sacos);
  if (!baixa.ok) {
    return baixa;
  }
  return sucesso({
    ...foto,
    produtosProntos: { ...foto.produtosProntos, [evento.suplemento]: baixa.valor.produtoPronto },
  });
}
