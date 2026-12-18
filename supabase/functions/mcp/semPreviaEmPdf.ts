import { falha } from '@central/dominio';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';

export function semPreviaEmPdf<Entrada extends { readonly modo: string }, Saida>(
  definicao: DefinicaoDaFuncao<Entrada, Saida>,
): DefinicaoDaFuncao<Entrada, Saida> {
  return {
    ...definicao,
    executar: (entrada, contexto) =>
      entrada.modo === 'previa'
        ? Promise.resolve(
            falha(
              falhaNaFuncao('entrada_invalida', {
                codigo: 'previa_so_no_app',
                campo: 'modo',
                detalhe: 'A prévia em PDF abre só no app; use o modo de entrega.',
              }),
            ),
          )
        : definicao.executar(entrada, contexto),
  };
}
