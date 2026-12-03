import type { ColunaDoPadrao, LinhaDoPadrao, SeloDaCelula } from '../tipos.ts';
import { CelulaDeTexto, type OpcaoDaCelula } from './CelulaDeTexto.tsx';

export type ColunaEditavel<I> = ColunaDoPadrao & {
  readonly ler: (item: I) => string;
  readonly escrever: (item: I, valor: string) => I;
  readonly opcoes: ReadonlyArray<OpcaoDaCelula>;
  readonly selo: (item: I) => SeloDaCelula;
};

function textoDaColuna<I>(coluna: ColunaEditavel<I>, item: I): string {
  const valor = coluna.ler(item);
  return coluna.opcoes.find((opcao) => opcao.valor === valor)?.rotulo ?? valor;
}

export function linhasDaTabela<I extends { readonly id: string }>(
  colunas: ReadonlyArray<ColunaEditavel<I>>,
  itens: ReadonlyArray<I>,
  publicados: ReadonlyArray<I>,
): ReadonlyArray<LinhaDoPadrao> {
  return itens.map((item) => {
    const publicado = publicados.find(({ id }) => id === item.id);
    return {
      id: item.id,
      celulas: colunas.map((coluna) => ({
        texto: textoDaColuna(coluna, item),
        situacao: publicado !== undefined && coluna.ler(publicado) === coluna.ler(item) ? 'normal' : 'alterada',
        selo: coluna.selo(item),
      })),
    };
  });
}

export function TabelaEditavelDoPadrao<I extends { readonly id: string }>(props: {
  readonly rotulo: string;
  readonly colunas: ReadonlyArray<ColunaEditavel<I>>;
  readonly itens: ReadonlyArray<I>;
  readonly publicados: ReadonlyArray<I>;
  readonly larguras: ReadonlyArray<string>;
  readonly aoMudar: (item: I) => void;
}) {
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label={props.rotulo} className="w-full table-fixed border-collapse text-sm">
        <colgroup>
          {props.colunas.map(({ rotulo }, posicao) => (
            <col key={rotulo} className={props.larguras[posicao]} />
          ))}
        </colgroup>
        <thead>
          <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
            {props.colunas.map(({ rotulo, alinhamento }) => (
              <th
                key={rotulo}
                scope="col"
                className={`px-4 py-2.5 ${alinhamento === 'direita' ? 'text-right' : 'text-left'}`}
              >
                {rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.itens.map((item) => {
            const publicado = props.publicados.find(({ id }) => id === item.id);
            return (
              <tr key={item.id} className="border-t border-border">
                {props.colunas.map((coluna) => (
                  <td key={coluna.rotulo} className="px-2 py-1">
                    <CelulaDeTexto
                      rotulo={`${coluna.rotulo} · ${props.colunas[0]?.ler(item) ?? item.id}`}
                      valor={coluna.ler(item)}
                      original={publicado === undefined ? null : coluna.ler(publicado)}
                      opcoes={coluna.opcoes}
                      aoMudar={(valor) => {
                        props.aoMudar(coluna.escrever(item, valor));
                      }}
                    />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
