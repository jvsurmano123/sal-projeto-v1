import type {
  CategoriaDoFechamentoDeConsumo,
  OrigemDoCustoNoFechamento,
  SugestaoDeAjusteDoConsumo,
} from '@central/dominio';

export type ConteudoDoFechamentoPublicado = {
  readonly ano: number;
  readonly mes: number;
  readonly comentario: string | null;
  readonly distribuidoKg: number;
  readonly completo: 'sim' | 'nao';
  readonly situacaoDoTotal: 'ok' | 'warning' | 'danger';
  readonly origemDoCustoDoTotal: OrigemDoCustoNoFechamento;
  readonly categorias: ReadonlyArray<CategoriaDoFechamentoDeConsumo>;
  readonly sugestao: SugestaoDeAjusteDoConsumo | null;
};
