import { textoDoNumero } from '../../comum';
import type { LinhaDeNucleo } from '../tipos.ts';

export function totaisPorMes(linhas: ReadonlyArray<LinhaDeNucleo>, meses: number): number[] {
  return Array.from({ length: meses }, (_, mes) =>
    linhas.reduce((soma, { toneladas }) => soma + (toneladas[mes] ?? 0), 0),
  );
}

export function TabelaDoNucleo(props: {
  readonly rotuloDoPrimeiro: string;
  readonly meses: ReadonlyArray<string>;
  readonly linhas: ReadonlyArray<LinhaDeNucleo>;
}) {
  const totais = totaisPorMes(props.linhas, props.meses.length);
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Toneladas por mês" className="w-full border-collapse text-sm tabular-nums">
        <thead>
          <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
            <th scope="col" className="min-w-52 px-3 py-2 text-left">
              {props.rotuloDoPrimeiro}
            </th>
            {props.meses.map((mes) => (
              <th key={mes} scope="col" className="px-2 py-2 text-right">
                {mes}
              </th>
            ))}
            <th scope="col" className="px-3 py-2 text-right">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {props.linhas.map((linha) => (
            <tr key={linha.id} className="border-t border-border">
              <th scope="row" className="px-3 py-2 text-left font-semibold">
                {linha.nome}
                <span className="block text-xs font-normal text-muted-foreground">{linha.detalhe}</span>
              </th>
              {linha.toneladas.map((valor, mes) => (
                <td key={props.meses[mes]} className="px-2 py-2 text-right">
                  {valor}
                </td>
              ))}
              <td className="px-3 py-2 text-right font-semibold">
                {textoDoNumero(linha.toneladas.reduce((soma, valor) => soma + valor, 0))} t
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-foreground font-semibold">
            <th scope="row" className="px-3 py-2 text-left">
              Total da região
            </th>
            {totais.map((valor, mes) => (
              <td key={props.meses[mes]} className="px-2 py-2 text-right">
                {valor}
              </td>
            ))}
            <td className="px-3 py-2 text-right">{textoDoNumero(totais.reduce((soma, valor) => soma + valor, 0))} t</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
