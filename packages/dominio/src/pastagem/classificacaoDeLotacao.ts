import type { FaixasDeLotacao } from './faixasDeLotacao.ts';
import type { KgPvPorHa } from './kgPvPorHa.ts';

export type RelacaoCargaSuporte =
  { readonly situacao: 'calculada'; readonly valor: number } | { readonly situacao: 'sem_suporte' };

export type ClassificacaoDeLotacao =
  | { readonly faixa: 'verde'; readonly situacao: 'dentro_do_suporte' }
  | { readonly faixa: 'amarelo'; readonly situacao: 'atencao' }
  | { readonly faixa: 'vermelho'; readonly situacao: 'acima_do_suporte' };

const DENTRO_DO_SUPORTE: ClassificacaoDeLotacao = { faixa: 'verde', situacao: 'dentro_do_suporte' };
const ATENCAO: ClassificacaoDeLotacao = { faixa: 'amarelo', situacao: 'atencao' };
const ACIMA_DO_SUPORTE: ClassificacaoDeLotacao = { faixa: 'vermelho', situacao: 'acima_do_suporte' };

export function relacaoCargaSuporte(carga: KgPvPorHa, suporte: KgPvPorHa): RelacaoCargaSuporte {
  if (carga === 0) {
    return { situacao: 'calculada', valor: 0 };
  }
  if (suporte === 0) {
    return { situacao: 'sem_suporte' };
  }
  return { situacao: 'calculada', valor: carga / suporte };
}

export function classificarLotacao(relacao: RelacaoCargaSuporte, faixas: FaixasDeLotacao): ClassificacaoDeLotacao {
  if (relacao.situacao === 'sem_suporte' || relacao.valor > faixas.limiteDoAmarelo) {
    return ACIMA_DO_SUPORTE;
  }
  return relacao.valor > faixas.limiteDoVerde ? ATENCAO : DENTRO_DO_SUPORTE;
}
