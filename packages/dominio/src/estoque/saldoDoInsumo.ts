import { marcar } from '../compartilhado/marca.ts';
import type { IdDeEvento } from '../compartilhado/ids.ts';
import type { ReaisPorKg } from '../compartilhado/dinheiro.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { SEM_PRECO, type CustoPorKg } from '../nutricao/custoDoSuplemento.ts';
import { paraGramas, quilosDeGramas, type Quilos } from '../nutricao/quilos.ts';
import type { PesoDoSaco } from '../nutricao/sacos.ts';

const DEZ_MILESIMOS_POR_REAL = 10_000;

export const PRECO_PENDENTE = { tipo: 'preco_pendente' } as const;

export type PrecoPendente = typeof PRECO_PENDENTE;

export type Embalagem = { readonly nome: string; readonly peso: PesoDoSaco };

export type EntradaComPrecoPendente = { readonly entradaId: IdDeEvento; readonly quilos: Quilos };

export type SaldoDoInsumo = {
  readonly quilos: Quilos;
  readonly quilosComPreco: Quilos;
  readonly valorPagoEmReais: number;
  readonly entradasComPrecoPendente: ReadonlyArray<EntradaComPrecoPendente>;
};

export type EntradaDeEstoque = {
  readonly entradaId: IdDeEvento;
  readonly embalagens: number;
  readonly embalagem: Embalagem;
  readonly preco: ReaisPorKg | PrecoPendente;
};

export type BaixaDeEstoque = { readonly quilos: Quilos; readonly motivo: string };

export type ErroDeQuantidade = { readonly codigo: 'quantidade_invalida'; readonly informado: number };

export type ErroDaEntrada = ErroDeQuantidade | { readonly codigo: 'preco_pago_zerado' };

export type ErroDoPreco =
  | { readonly codigo: 'preco_pago_zerado' }
  | { readonly codigo: 'entrada_sem_preco_pendente'; readonly entradaId: IdDeEvento };

export type ErroDaBaixa =
  | ErroDeQuantidade
  | { readonly codigo: 'baixa_sem_motivo' }
  | { readonly codigo: 'baixa_maior_que_o_saldo'; readonly saldo: Quilos; readonly pedido: Quilos };

export const SALDO_VAZIO: SaldoDoInsumo = {
  quilos: quilosDeGramas(0),
  quilosComPreco: quilosDeGramas(0),
  valorPagoEmReais: 0,
  entradasComPrecoPendente: [],
};

export function converterEmbalagens(embalagens: number, embalagem: Embalagem): Resultado<Quilos, ErroDeQuantidade> {
  if (!Number.isFinite(embalagens) || embalagens <= 0) {
    return falha({ codigo: 'quantidade_invalida', informado: embalagens });
  }
  return sucesso(quilosDeGramas(Math.round(embalagens * paraGramas(embalagem.peso))));
}

export function registrarEntrada(
  saldo: SaldoDoInsumo,
  entrada: EntradaDeEstoque,
): Resultado<SaldoDoInsumo, ErroDaEntrada> {
  const quilos = converterEmbalagens(entrada.embalagens, entrada.embalagem);
  if (!quilos.ok) {
    return quilos;
  }
  const comQuantidade = { ...saldo, quilos: somarQuilos(saldo.quilos, quilos.valor) };
  if (typeof entrada.preco !== 'number') {
    return sucesso({
      ...comQuantidade,
      entradasComPrecoPendente: [
        ...saldo.entradasComPrecoPendente,
        { entradaId: entrada.entradaId, quilos: quilos.valor },
      ],
    });
  }
  return valorizar(comQuantidade, quilos.valor, entrada.preco);
}

export function completarPreco(
  saldo: SaldoDoInsumo,
  entradaId: IdDeEvento,
  preco: ReaisPorKg,
): Resultado<SaldoDoInsumo, ErroDoPreco> {
  const pendente = saldo.entradasComPrecoPendente.find((entrada) => entrada.entradaId === entradaId);
  if (pendente === undefined) {
    return falha({ codigo: 'entrada_sem_preco_pendente', entradaId });
  }
  const semPendencia = {
    ...saldo,
    entradasComPrecoPendente: saldo.entradasComPrecoPendente.filter((entrada) => entrada !== pendente),
  };
  return valorizar(semPendencia, pendente.quilos, preco);
}

export function custoMedio(saldo: SaldoDoInsumo): CustoPorKg {
  if (saldo.quilosComPreco === 0) {
    return SEM_PRECO;
  }
  const dezMilesimos = Math.round((saldo.valorPagoEmReais / saldo.quilosComPreco) * DEZ_MILESIMOS_POR_REAL);
  return marcar<number, 'ReaisPorKg'>(dezMilesimos / DEZ_MILESIMOS_POR_REAL);
}

export function registrarBaixa(saldo: SaldoDoInsumo, baixa: BaixaDeEstoque): Resultado<SaldoDoInsumo, ErroDaBaixa> {
  if (baixa.motivo.trim() === '') {
    return falha({ codigo: 'baixa_sem_motivo' });
  }
  if (baixa.quilos === 0) {
    return falha({ codigo: 'quantidade_invalida', informado: baixa.quilos });
  }
  if (paraGramas(baixa.quilos) > paraGramas(saldo.quilos)) {
    return falha({ codigo: 'baixa_maior_que_o_saldo', saldo: saldo.quilos, pedido: baixa.quilos });
  }
  return sucesso({ ...saldo, quilos: quilosDeGramas(paraGramas(saldo.quilos) - paraGramas(baixa.quilos)) });
}

function somarQuilos(saldo: number, diferenca: number): Quilos {
  return quilosDeGramas(paraGramas(saldo) + paraGramas(diferenca));
}

function valorizar(
  saldo: SaldoDoInsumo,
  quilos: Quilos,
  preco: ReaisPorKg,
): Resultado<SaldoDoInsumo, { readonly codigo: 'preco_pago_zerado' }> {
  if (preco === 0) {
    return falha({ codigo: 'preco_pago_zerado' });
  }
  return sucesso({
    ...saldo,
    quilosComPreco: somarQuilos(saldo.quilosComPreco, quilos),
    valorPagoEmReais: saldo.valorPagoEmReais + quilos * preco,
  });
}
