import type { SistemaDaDietaDaTelaDeNutricao } from '@central/aplicacao';
import { cn } from '@central/ui';
import { diasDoGiro, kgMedioPorDia } from './calculosDaDieta.ts';
import { decimal } from './formatar.ts';

const CELULA = 'px-4 py-3 align-middle';
const NUMERO = `${CELULA} text-right tabular-nums`;

function Cabecalho(props: { readonly ingredientes: readonly string[] }) {
  return (
    <thead className="bg-secondary text-xs leading-4 font-semibold text-muted-foreground">
      <tr>
        <th scope="col" className={cn(CELULA, 'text-left')}>
          Fase
        </th>
        <th scope="col" className={NUMERO}>
          Dias
        </th>
        <th scope="col" className={NUMERO}>
          kg/cab/dia
        </th>
        {props.ingredientes.map((ingrediente) => (
          <th key={ingrediente} scope="col" className={NUMERO}>
            {ingrediente}
          </th>
        ))}
      </tr>
    </thead>
  );
}

export function TabelaDasFases(props: { readonly sistema: SistemaDaDietaDaTelaDeNutricao }) {
  const { sistema } = props;
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table
        aria-label={`Fases de ${sistema.nome}`}
        className="w-full border-collapse text-sm leading-5 text-foreground"
      >
        <Cabecalho ingredientes={sistema.ingredientes} />
        <tbody>
          {sistema.fases.map((fase) => (
            <tr key={fase.nome} className="border-t border-border">
              <th scope="row" className={cn(CELULA, 'text-left font-normal')}>
                {fase.nome}
              </th>
              <td className={NUMERO}>{fase.dias}</td>
              <td className={cn(NUMERO, 'font-semibold')}>{decimal(fase.kgPorCabecaDia, 1)}</td>
              {sistema.ingredientes.map((ingrediente) => {
                const pct = fase.composicaoPct[ingrediente];
                return (
                  <td key={ingrediente} className={NUMERO}>
                    {pct === undefined ? '—' : `${decimal(pct, 0)}%`}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-foreground font-semibold">
            <th scope="row" className={cn(CELULA, 'text-left')}>
              Ciclo
            </th>
            <td className={NUMERO}>{diasDoGiro(sistema)}</td>
            <td className={NUMERO}>≈ {decimal(kgMedioPorDia(sistema), 1)}</td>
            <td colSpan={sistema.ingredientes.length} className={cn(CELULA, 'font-normal text-muted-foreground')}>
              média ponderada por dia
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
