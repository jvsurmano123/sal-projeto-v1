import type { OrigemDoCustoDaTelaDeNutricao } from '@central/aplicacao';
import { cn } from '@central/ui';
import { inteiro } from './formatar.ts';
import { SeloDeIncompleto, ValorAproximado } from './MarcaDeIncompleto.tsx';

const SEM_VALOR = '—';

function SeloDaOrigemDoCusto({ origem }: { readonly origem: OrigemDoCustoDaTelaDeNutricao }) {
  if (origem === 'sem_base') {
    return (
      <span className="rounded-[3px] bg-secondary px-[5px] py-px text-[11px] leading-[14px] font-semibold text-muted-foreground">
        sem base
      </span>
    );
  }
  const real = origem === 'real';
  return (
    <span
      className={cn(
        'rounded-[3px] px-[5px] py-px text-[11px] leading-[14px] font-semibold',
        real ? 'bg-status-ok-soft text-status-ok' : 'bg-status-estimated-soft text-status-estimated',
      )}
    >
      {real ? 'real' : 'estimado'}
    </span>
  );
}

export function CelulaDoCusto(props: {
  readonly valor: string | null;
  readonly origem: OrigemDoCustoDaTelaDeNutricao;
  readonly mostrar: 'sim' | 'nao';
}) {
  if (props.mostrar === 'nao') return <td className="px-3" />;
  return (
    <td className="px-3">
      <span className="flex w-[144px] items-center justify-end gap-1.5">
        <span className="grow text-right text-[14px] leading-[18px] tabular-nums">{props.valor ?? SEM_VALOR}</span>
        <span className="flex w-[62px] shrink-0 justify-end">
          <SeloDaOrigemDoCusto origem={props.origem} />
        </span>
      </span>
    </td>
  );
}

export function CelulaDoReal(props: {
  readonly valor: number;
  readonly incompleto: 'sim' | 'nao';
  readonly diasDoIncompleto: number;
  readonly fazendaId: string;
  readonly destaque: 'sim' | 'nao';
}) {
  return (
    <td className={cn('px-3 text-right tabular-nums', props.destaque === 'sim' && 'font-semibold')}>
      <span className="inline-flex items-center justify-end gap-1.5">
        <ValorAproximado valor={inteiro(props.valor)} incompleto={props.incompleto} />
        {props.incompleto === 'sim' ? (
          <SeloDeIncompleto dias={props.diasDoIncompleto} fazendaId={props.fazendaId} />
        ) : null}
      </span>
    </td>
  );
}
