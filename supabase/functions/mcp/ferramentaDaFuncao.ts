import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { daFuncao, type DescricaoDaFerramenta, type FerramentaDoAgente } from './ferramentas.ts';

export type FerramentaDaFuncao = DescricaoDaFerramenta & {
  readonly ligar: (descricao: DescricaoDaFerramenta) => FerramentaDoAgente;
};

export function comFuncao<Entrada, Saida>(fabrica: () => DefinicaoDaFuncao<Entrada, Saida>) {
  return (descricao: DescricaoDaFerramenta): FerramentaDoAgente => daFuncao(descricao, fabrica());
}

export function ligarFerramenta({ ligar, ...descricao }: FerramentaDaFuncao): FerramentaDoAgente {
  return ligar(descricao);
}
