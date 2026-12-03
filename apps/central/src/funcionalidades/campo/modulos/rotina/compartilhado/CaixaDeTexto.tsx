import { cn } from '@central/ui';
import { useId } from 'react';
import { ANEL_DE_FOCO_NA_CAIXA, ROTULO_DE_CAMPO } from './classes.ts';

type Props = {
  readonly valor: string;
  readonly aoMudar: (valor: string) => void;
  readonly rotulo?: string;
  readonly nome?: string;
  readonly placeholder?: string;
  readonly compacta?: boolean;
  readonly className?: string;
};

export function CaixaDeTexto({ valor, aoMudar, rotulo, nome, placeholder, compacta, className }: Props) {
  const id = useId();
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      {rotulo === undefined ? null : (
        <label htmlFor={id} className={ROTULO_DE_CAMPO}>
          {rotulo}
        </label>
      )}
      <input
        id={id}
        type="text"
        aria-label={rotulo === undefined ? nome : undefined}
        placeholder={placeholder}
        value={valor}
        onChange={(evento) => {
          aoMudar(evento.target.value);
        }}
        className={cn(
          'w-full min-w-0 rounded-none border-2 border-input bg-card px-3 text-base text-foreground outline-none placeholder:text-muted-foreground',
          compacta === true ? 'h-13' : 'h-14',
          ANEL_DE_FOCO_NA_CAIXA,
        )}
      />
    </div>
  );
}
