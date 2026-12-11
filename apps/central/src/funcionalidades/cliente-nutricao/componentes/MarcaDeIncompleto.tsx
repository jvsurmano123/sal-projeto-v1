import { cn } from '@central/ui';
import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';

function textoDoIncompleto(dias: number) {
  return `Faltam ${String(dias)} ${dias === 1 ? 'dia' : 'dias'} de lançamento · Ver lançamentos ›`;
}

export function LinhaDoIncompleto(props: { readonly dias: number; readonly className?: string }) {
  return (
    <span className={cn('block text-[12px] leading-4 text-muted-foreground', props.className)}>
      {textoDoIncompleto(props.dias)}
    </span>
  );
}

export function SeloDeIncompleto(props: { readonly dias: number; readonly fazendaId: string }) {
  return (
    <Link
      to={enderecoDaFazenda(props.fazendaId, 'distribuicoes')}
      title={textoDoIncompleto(props.dias)}
      className="inline-flex shrink-0 items-center rounded-[3px] border border-dashed border-status-warning px-[5px] text-[11px] leading-[14px] font-semibold text-status-warning"
    >
      incompleto
    </Link>
  );
}

export function ValorAproximado(props: {
  readonly valor: string;
  readonly incompleto: 'sim' | 'nao';
  readonly className?: string;
}) {
  return (
    <span
      className={cn('tabular-nums', props.incompleto === 'sim' && 'font-semibold text-status-warning', props.className)}
    >
      {props.incompleto === 'sim' ? '≈' : ''}
      {props.valor}
    </span>
  );
}
