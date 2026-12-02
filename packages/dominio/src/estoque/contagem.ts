import type { DiaDaFazenda } from '../compartilhado/datas.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { paraGramas, quilosDeGramas, type Quilos } from '../nutricao/quilos.ts';
import type { SaldoDoInsumo } from './saldoDoInsumo.ts';
import { VERSAO_REGRA_DO_ESTOQUE } from './versaoDaRegra.ts';

export type ContagemDeEstoque = { readonly quilosContados: Quilos; readonly contadoEm: DiaDaFazenda };

export type AjusteDeEstoque = {
  readonly tipo: 'ajuste';
  readonly situacao: 'aguardando_aprovacao';
  readonly contadoEm: DiaDaFazenda;
  readonly quilosContados: Quilos;
  readonly saldoNaContagem: Quilos;
  readonly diferencaEmQuilos: number;
  readonly versaoDaRegra: typeof VERSAO_REGRA_DO_ESTOQUE;
};

export type ResultadoDaContagem = { readonly tipo: 'sem_diferenca' } | AjusteDeEstoque;

export type ErroDoAjuste = {
  readonly codigo: 'ajuste_deixa_saldo_negativo';
  readonly saldo: Quilos;
  readonly diferencaEmQuilos: number;
};

export function contarEstoque(saldoNoAparelho: SaldoDoInsumo, contagem: ContagemDeEstoque): ResultadoDaContagem {
  const diferencaEmGramas = paraGramas(contagem.quilosContados) - paraGramas(saldoNoAparelho.quilos);
  if (diferencaEmGramas === 0) {
    return { tipo: 'sem_diferenca' };
  }
  return {
    tipo: 'ajuste',
    situacao: 'aguardando_aprovacao',
    contadoEm: contagem.contadoEm,
    quilosContados: contagem.quilosContados,
    saldoNaContagem: saldoNoAparelho.quilos,
    diferencaEmQuilos: quilosDeGramas(diferencaEmGramas),
    versaoDaRegra: VERSAO_REGRA_DO_ESTOQUE,
  };
}

export function aprovarAjuste(
  saldoAtual: SaldoDoInsumo,
  ajuste: AjusteDeEstoque,
): Resultado<SaldoDoInsumo, ErroDoAjuste> {
  const gramas = paraGramas(saldoAtual.quilos) + paraGramas(ajuste.diferencaEmQuilos);
  if (gramas < 0) {
    return falha({
      codigo: 'ajuste_deixa_saldo_negativo',
      saldo: saldoAtual.quilos,
      diferencaEmQuilos: ajuste.diferencaEmQuilos,
    });
  }
  return sucesso({ ...saldoAtual, quilos: quilosDeGramas(gramas) });
}
