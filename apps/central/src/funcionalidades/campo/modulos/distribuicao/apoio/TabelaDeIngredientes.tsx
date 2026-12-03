import { cn } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import type { LinhaDaBatida } from './calculosDaBatida.ts';

export function TabelaDeIngredientes({ linhas }: { readonly linhas: ReadonlyArray<LinhaDaBatida> }) {
  if (linhas.length === 0) return null;
  return (
    <table className="w-full border border-border bg-card text-left">
      <thead className="bg-secondary">
        <tr>
          <th scope="col" className="px-3 py-2 text-base leading-5 font-semibold">
            Ingrediente
          </th>
          <th scope="col" className="px-3 py-2 text-right text-base leading-5 font-semibold">
            kg na batida
          </th>
        </tr>
      </thead>
      <tbody>
        {linhas.map((linha) => (
          <tr
            key={linha.chave}
            className={cn('border-t border-border', linha.insuficiente && 'bg-status-danger-soft text-status-danger')}
          >
            <th scope="row" className="px-3 py-2 text-left font-normal">
              <span className="block text-lg leading-6 font-semibold">{linha.nome}</span>
              <span className={cn('block text-base leading-5', linha.insuficiente && 'font-semibold')}>
                {linha.insuficiente
                  ? `disponível: ${numero(linha.saldo, 1)} kg · insuficiente`
                  : `disponível: ${numero(linha.saldo, 1)} kg`}
              </span>
            </th>
            <td className="px-3 py-2 text-right text-xl font-bold tabular-nums">{numero(linha.quilos, 1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
