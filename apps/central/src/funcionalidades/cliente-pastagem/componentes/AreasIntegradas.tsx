import type { AreaIntegradaDaTelaDePastagem } from '@central/aplicacao';
import { cn } from '@central/ui';
import { MESES_CURTOS } from './GraficoDeChuva.tsx';

const CLASSE_DO_MES: Record<AreaIntegradaDaTelaDePastagem['meses'][number], string> = {
  pastejo: 'bg-chart-3',
  lavoura: 'border border-dashed border-status-warning bg-status-warning-soft',
  livre: 'bg-secondary',
};

function FaixaDeMeses({ area }: { readonly area: AreaIntegradaDaTelaDePastagem }) {
  return (
    <ol aria-label={`Meses de ${area.nome}`} className="flex gap-0.5">
      {area.meses.map((uso, indice) => (
        <li key={MESES_CURTOS[indice]} className={cn('h-4 w-5 shrink-0', CLASSE_DO_MES[uso])}>
          <span className="sr-only">
            {MESES_CURTOS[indice]}: {uso}
          </span>
        </li>
      ))}
    </ol>
  );
}

function LinhaDaArea({ area }: { readonly area: AreaIntegradaDaTelaDePastagem }) {
  const toneladas = (area.areaHa * area.kgMsPorHa) / 1000;
  return (
    <tr className="border-t border-border">
      <td className="px-3 py-2">
        <span className="block font-semibold">{area.nome}</span>
        <span className="text-xs text-muted-foreground">{area.origem}</span>
      </td>
      <td className="px-3 py-2 text-right tabular-nums">{area.areaHa}</td>
      <td className="px-3 py-2">{area.tipo}</td>
      <td className="px-3 py-2">
        <FaixaDeMeses area={area} />
      </td>
      <td className="px-3 py-2 text-right tabular-nums">
        <span className="font-semibold">{area.kgMsPorHa.toLocaleString('pt-BR')}</span>
        <span className="text-muted-foreground"> · {toneladas.toLocaleString('pt-BR')} t</span>
      </td>
    </tr>
  );
}

const COLUNAS = ['Área', 'ha', 'Tipo', 'Meses · pastejo · lavoura (pasto indisponível)', 'Produção kg MS/ha'];

export function AreasIntegradas(props: { readonly areas: readonly AreaIntegradaDaTelaDePastagem[] }) {
  return (
    <section aria-label="Áreas integradas" className="flex flex-col gap-4 border border-border bg-card p-4 lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-titulo-3 font-semibold">Áreas integradas (ILP)</h3>
          <p className="text-sm text-muted-foreground">
            Entram na oferta do planejamento alimentar nos meses de pastejo. O pasto fica indisponível nos meses de
            lavoura.
          </p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table aria-label="Áreas integradas" className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-secondary text-xs font-semibold">
            <tr>
              {COLUNAS.map((coluna) => (
                <th key={coluna} scope="col" className="px-3 py-2">
                  {coluna}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {props.areas.length === 0 ? (
              <tr className="border-t border-border">
                <td colSpan={COLUNAS.length} className="px-3 py-4 text-sm text-muted-foreground">
                  Ainda não há área integrada cadastrada nesta fazenda.
                </td>
              </tr>
            ) : (
              props.areas.map((area) => <LinhaDaArea key={area.id} area={area} />)
            )}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">{MESES_CURTOS.join(' · ')}</p>
      </div>
    </section>
  );
}
