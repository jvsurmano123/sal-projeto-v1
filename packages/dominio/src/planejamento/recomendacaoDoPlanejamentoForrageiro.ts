import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type ErroDaRecomendacaoDoPlanejamentoForrageiro = { readonly codigo: 'recomendacao_vazia' };

export function validarRecomendacaoDoPlanejamentoForrageiro(
  texto: string,
): Resultado<string, ErroDaRecomendacaoDoPlanejamentoForrageiro> {
  return texto.trim() === '' ? falha({ codigo: 'recomendacao_vazia' }) : sucesso(texto);
}
