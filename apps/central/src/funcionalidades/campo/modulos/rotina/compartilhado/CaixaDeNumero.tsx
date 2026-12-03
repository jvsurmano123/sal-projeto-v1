import { cn } from '@central/ui';
import { useId } from 'react';
import { ANEL_DE_FOCO_NA_CAIXA, ROTULO_DE_CAMPO } from './classes.ts';

type Props = {
  readonly unidade: string;
  readonly valor: string;
  readonly aoMudar: (valor: string) => void;
  readonly rotulo?: string;
  readonly nome?: string;
  readonly compacta?: boolean;
  readonly forte?: boolean;
  readonly tracejada?: boolean;
  readonly desabilitada?: boolean;
  readonly className?: string;
};

function bordaDaCaixa({ forte, tracejada }: Pick<Props, 'forte' | 'tracejada'>): string {
  if (tracejada === true) return 'border-dashed border-input';
  return forte === true ? 'border-foreground' : 'border-input';
}

export function CaixaDeNumero(props: Props) {
  const { unidade, valor, aoMudar, rotulo, nome, compacta, desabilitada, className } = props;
  const id = useId();
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      {rotulo === undefined ? null : (
        <label htmlFor={id} className={ROTULO_DE_CAMPO}>
          {rotulo}
        </label>
      )}
      <div
        className={cn(
          'flex rounded-none border-2 bg-card',
          compacta === true ? 'h-13' : 'h-14',
          bordaDaCaixa(props),
          ANEL_DE_FOCO_NA_CAIXA,
        )}
      >
        <input
          id={id}
          type="text"
          inputMode="decimal"
          placeholder="—"
          aria-label={rotulo === undefined ? nome : undefined}
          value={valor}
          disabled={desabilitada === true}
          onChange={(evento) => {
            aoMudar(evento.target.value);
          }}
          className={cn(
            'min-w-0 grow bg-transparent pr-2 text-right font-semibold text-foreground tabular-nums outline-none placeholder:font-normal placeholder:text-muted-foreground',
            compacta === true ? 'text-lg' : 'text-xl',
          )}
        />
        <span className="flex shrink-0 items-center bg-secondary px-2.5 text-base text-foreground">{unidade}</span>
      </div>
    </div>
  );
}
