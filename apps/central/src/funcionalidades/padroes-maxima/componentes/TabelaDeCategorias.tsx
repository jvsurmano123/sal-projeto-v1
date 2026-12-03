import type { CategoriaAnimal } from '../tipos.ts';
import { type CampoDaCategoria, LinhaDaCategoria } from './LinhaDaCategoria.tsx';

export type EdicaoDaCategoria = { readonly id: string; readonly campo: CampoDaCategoria; readonly valor: number };

export function consumoInvalido(categoria: CategoriaAnimal, maximo: number): boolean {
  return categoria.consumoPercentualDoPv > maximo || categoria.consumoPercentualDoPv <= 0;
}

export function contarAlteracoes(categorias: ReadonlyArray<CategoriaAnimal>): number {
  return categorias.reduce(
    (soma, c) =>
      soma +
      Number(c.pesoDeReferencia !== c.pesoOriginal) +
      Number(c.uaPorCabeca !== c.uaOriginal) +
      Number(c.consumoPercentualDoPv !== c.consumoOriginal),
    0,
  );
}

const CABECALHOS = [
  'Categoria',
  'Sexo',
  'Idade (meses)',
  'Peso ref. (kg)',
  'UA por cab.',
  'Consumo % PV',
  'Passa a ser (por idade)',
];

export function TabelaDeCategorias(props: {
  readonly categorias: ReadonlyArray<CategoriaAnimal>;
  readonly maximo: number;
  readonly modo: 'rascunho' | 'publicado';
  readonly aoEditar: (edicao: EdicaoDaCategoria) => void;
}) {
  const editar = (id: string, campo: CampoDaCategoria, valor: number) => {
    props.aoEditar({ id, campo, valor });
  };
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Categorias animais" className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
            {CABECALHOS.map((rotulo, posicao) => (
              <th
                key={rotulo}
                scope="col"
                className={`px-3 py-2 ${posicao >= 3 && posicao <= 5 ? 'text-right' : 'text-left'}`}
              >
                {rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.categorias.map((c) => (
            <LinhaDaCategoria
              key={c.id}
              categoria={c}
              modo={props.modo}
              situacao={consumoInvalido(c, props.maximo) ? 'invalida' : 'valida'}
              maximo={props.maximo}
              aoEditar={editar}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
