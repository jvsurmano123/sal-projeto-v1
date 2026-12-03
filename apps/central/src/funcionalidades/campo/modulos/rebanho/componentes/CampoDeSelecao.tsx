import { cn } from '@central/ui';
import { useId } from 'react';

export type OpcaoDeSelecao = { readonly valor: string; readonly rotulo: string };

export type PropsCampoDeSelecao = {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (valor: string) => void;
  readonly opcoes: ReadonlyArray<OpcaoDeSelecao>;
  readonly vazio?: string;
  readonly erro?: string;
  readonly className?: string;
};

export function CampoDeSelecao({ rotulo, valor, aoMudar, opcoes, vazio, erro, className }: PropsCampoDeSelecao) {
  const id = useId();
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-base leading-5 font-medium text-foreground">
        {rotulo}
      </label>
      <select
        id={id}
        value={valor}
        aria-invalid={erro !== undefined || undefined}
        aria-describedby={erro === undefined ? undefined : `${id}-erro`}
        onChange={(evento) => {
          aoMudar(evento.target.value);
        }}
        className={cn(
          'h-12 w-full rounded-none bg-card px-3 text-base text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
          erro === undefined ? 'border-2 border-input' : 'border-2 border-destructive',
        )}
      >
        {vazio === undefined ? null : <option value="">{vazio}</option>}
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
      {erro === undefined ? null : (
        <p id={`${id}-erro`} className="text-base leading-5 text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
