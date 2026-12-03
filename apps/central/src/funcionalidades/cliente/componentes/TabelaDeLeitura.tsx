import { cn } from '@central/ui';
import type { ReactNode } from 'react';

export type ColunaDeLeitura<Linha> = {
  readonly id: string;
  readonly titulo: string;
  readonly tipo: 'texto' | 'numero';
  readonly celula: (linha: Linha) => ReactNode;
};

export function TabelaDeLeitura<Linha>(props: {
  readonly rotulo: string;
  readonly colunas: readonly ColunaDeLeitura<Linha>[];
  readonly linhas: readonly Linha[];
  readonly chaveDaLinha: (linha: Linha) => string;
  readonly vazio: string;
}) {
  if (props.linhas.length === 0) return <p className="text-sm leading-5 text-muted-foreground">{props.vazio}</p>;
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label={props.rotulo} className="w-full border-collapse text-left text-sm leading-5">
        <thead className="bg-secondary text-xs leading-4">
          <tr>
            {props.colunas.map((coluna) => (
              <th
                key={coluna.id}
                scope="col"
                className={cn('px-3 py-2.5 font-semibold whitespace-nowrap', coluna.tipo === 'numero' && 'text-right')}
              >
                {coluna.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.linhas.map((linha) => (
            <tr key={props.chaveDaLinha(linha)} className="border-t border-border hover:bg-secondary">
              {props.colunas.map((coluna) => (
                <td
                  key={coluna.id}
                  className={cn('px-3 py-2 align-middle', coluna.tipo === 'numero' && 'text-right tabular-nums')}
                >
                  {coluna.celula(linha)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
