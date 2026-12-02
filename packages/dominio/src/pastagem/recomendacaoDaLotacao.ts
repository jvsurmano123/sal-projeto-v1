import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type RecomendacaoDoPasto = { readonly pastoId: string; readonly texto: string };

export type RecomendacaoDaLotacao = {
  readonly geral: string;
  readonly porPasto: ReadonlyArray<RecomendacaoDoPasto>;
};

export type ErroDaRecomendacaoDaLotacao =
  | { readonly codigo: 'recomendacao_geral_vazia' }
  | { readonly codigo: 'recomendacao_do_pasto_vazia'; readonly pastoId: string }
  | { readonly codigo: 'pasto_repetido_na_recomendacao'; readonly pastoId: string };

export function validarRecomendacaoDaLotacao(
  recomendacao: RecomendacaoDaLotacao,
): Resultado<RecomendacaoDaLotacao, ErroDaRecomendacaoDaLotacao> {
  if (estaEmBranco(recomendacao.geral)) {
    return falha({ codigo: 'recomendacao_geral_vazia' });
  }
  const { porPasto } = recomendacao;
  const vazia = porPasto.find(({ texto }) => estaEmBranco(texto));
  if (vazia !== undefined) {
    return falha({ codigo: 'recomendacao_do_pasto_vazia', pastoId: vazia.pastoId });
  }
  const repetida = porPasto.find(
    ({ pastoId }, indice) => porPasto.findIndex((outra) => outra.pastoId === pastoId) !== indice,
  );
  if (repetida !== undefined) {
    return falha({ codigo: 'pasto_repetido_na_recomendacao', pastoId: repetida.pastoId });
  }
  return sucesso(recomendacao);
}

function estaEmBranco(texto: string): boolean {
  return texto.trim() === '';
}
