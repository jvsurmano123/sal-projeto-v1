import type { AlertaEsperado, CategoriaSemPlanoNoPan } from '../tipos.ts';

export function categoriasSemPlanoNoPan({
  categorias,
}: {
  readonly categorias: ReadonlyArray<CategoriaSemPlanoNoPan>;
}): ReadonlyArray<AlertaEsperado> {
  return categorias.flatMap((categoria) => {
    if (categoria.comPlano) return [];
    return [
      {
        tipo: 'categoria_sem_plano_no_pan',
        origemId: categoria.categoriaId,
        gravidade: 'atencao',
        titulo: `Categoria sem plano no PAN · ${categoria.nome}`,
        detalhe: 'A categoria está no rebanho e não tem plano no PAN deste mês',
      },
    ];
  });
}
