import type { CategoriaAnimal } from '../tipos.ts';
import { CelulaEditavel } from './CelulaEditavel.tsx';

export type CampoDaCategoria = 'pesoDeReferencia' | 'uaPorCabeca' | 'consumoPercentualDoPv';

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
  const editar = (id: string, campo: CampoDaCategoria) => (valor: number) => {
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
          {props.categorias.map((c) => {
            const invalido = consumoInvalido(c, props.maximo);
            return (
              <tr key={c.id} className="border-t border-border">
                <th scope="row" className="px-3 py-1.5 text-left font-semibold">
                  {c.nome}
                </th>
                <td className="px-3 py-1.5">{c.sexo}</td>
                <td className="px-3 py-1.5">{c.idade}</td>
                {props.modo === 'rascunho' ? (
                  <>
                    <td className="px-1 py-1 text-right">
                      <span className="inline-flex items-center gap-1">
                        {c.pesoEstimado === 'sim' ? <span title="Estimado, sem pesagem">≈</span> : null}
                        <CelulaEditavel
                          rotulo={`Peso de referência de ${c.nome}`}
                          valor={c.pesoDeReferencia}
                          original={c.pesoOriginal}
                          casas={0}
                          invalida="nao"
                          aoMudar={editar(c.id, 'pesoDeReferencia')}
                        />
                      </span>
                    </td>
                    <td className="px-1 py-1 text-right">
                      <CelulaEditavel
                        rotulo={`UA por cabeça de ${c.nome}`}
                        valor={c.uaPorCabeca}
                        original={c.uaOriginal}
                        casas={2}
                        invalida="nao"
                        aoMudar={editar(c.id, 'uaPorCabeca')}
                      />
                    </td>
                    <td className="px-1 py-1 text-right">
                      <CelulaEditavel
                        rotulo={`Consumo em % do PV de ${c.nome}`}
                        valor={c.consumoPercentualDoPv}
                        original={c.consumoOriginal}
                        casas={1}
                        invalida={invalido ? 'sim' : 'nao'}
                        aoMudar={editar(c.id, 'consumoPercentualDoPv')}
                      />
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-3 py-1.5 text-right tabular-nums">{c.pesoDeReferencia}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{c.uaPorCabeca}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{c.consumoPercentualDoPv}</td>
                  </>
                )}
                <td className={`px-3 py-1.5 ${invalido ? 'text-status-danger' : ''}`}>
                  {invalido ? `Acima do máx. (${props.maximo.toLocaleString('pt-BR')} % PV)` : c.passaASer}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
