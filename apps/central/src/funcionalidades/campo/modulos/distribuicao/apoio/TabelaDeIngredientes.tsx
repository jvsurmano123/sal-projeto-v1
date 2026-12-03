import { cn } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import type { LinhaDaBatida } from './calculosDaBatida.ts';

export function TabelaDeIngredientes({ linhas }: { readonly linhas: ReadonlyArray<LinhaDaBatida> }) {
  if (linhas.length === 0) return null;
  return (
    <table className="w-full border border-border bg-card text-left">
      <thead className="bg-secondary">
        <tr>
          <th scope="col" className="px-3 py-2.5 text-base leading-5 font-semibold">
            Ingrediente
          </th>
          <th scope="col" className="px-3 py-2.5 text-right text-base leading-5 font-semibold">
            kg na batida
          </th>
        </tr>
      </thead>
      <tbody>
        {linhas.map((linha) => (
          <tr key={linha.chave} className={cn('border-t border-border', linha.insuficiente && 'bg-status-danger-soft')}>
            <th scope="row" className="h-14 px-3 py-1.5 text-left font-normal">
              <span className="block text-base leading-5 font-semibold">{linha.nome}</span>
              <span
                className={cn('block text-base leading-5', linha.insuficiente && 'font-semibold text-status-danger')}
              >
                {linha.insuficiente
                  ? `disponível: ${numero(linha.saldo, 1)} kg · insuficiente`
                  : `disponível: ${numero(linha.saldo, 1)} kg`}
              </span>
            </th>
            <td
              className={cn(
                'px-3 py-1.5 text-right text-lg leading-5.5 font-semibold tabular-nums',
                linha.insuficiente && 'text-status-danger',
              )}
            >
              {numero(linha.quilos, 1)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
