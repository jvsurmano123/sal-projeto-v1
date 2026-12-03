import { SemBase } from './SemBase.tsx';

export function percentualDaCarga(horas: number, capacidade: number): number {
  return Math.round((horas / capacidade) * 100);
}

export function percentualSeHouverBase(horas: number, capacidade: number | null): number | null {
  return capacidade === null || capacidade === 0 ? null : percentualDaCarga(horas, capacidade);
}

export function textoDoPercentual(percentual: number | null) {
  return percentual === null ? <SemBase /> : `${String(percentual)}%`;
}

const ESCALA_MAXIMA = 120;

export function BarraDeCarga(props: { readonly horas: number; readonly capacidade: number | null }) {
  const percentual = percentualSeHouverBase(props.horas, props.capacidade);
  if (percentual === null) {
    return (
      <div
        aria-label={`${String(props.horas)} h no mês, sem capacidade-alvo cadastrada`}
        className="h-1.5 min-w-32 border border-dashed border-muted-foreground bg-secondary"
      />
    );
  }
  const largura = Math.min(percentual, ESCALA_MAXIMA);
  const cor = percentual > 100 ? 'bg-status-warning' : 'bg-status-ok';
  return (
    <div
      role="meter"
      aria-label={`Carga de ${String(props.horas)} h para ${String(props.capacidade)} h`}
      aria-valuenow={percentual}
      aria-valuemin={0}
      aria-valuemax={ESCALA_MAXIMA}
      className="relative h-1.5 min-w-32 bg-secondary"
    >
      <span
        className={`absolute inset-y-0 left-0 ${cor}`}
        style={{ width: `${String((largura / ESCALA_MAXIMA) * 100)}%` }}
      />
      <span
        aria-hidden="true"
        className="absolute -inset-y-1 border-l border-dashed border-foreground"
        style={{ left: `${String((100 / ESCALA_MAXIMA) * 100)}%` }}
      />
    </div>
  );
}
