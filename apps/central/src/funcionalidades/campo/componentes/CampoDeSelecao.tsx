import { cn } from '@central/ui';
import { ChevronDown } from 'lucide-react';
import { useId } from 'react';

export type OpcaoDeSelecao = { readonly valor: string; readonly rotulo: string };

export type PropsCampoDeSelecao = {
  readonly rotulo: string;
  readonly valor: string;
  readonly aoMudar: (valor: string) => void;
  readonly opcoes: ReadonlyArray<OpcaoDeSelecao>;
  readonly vazio?: string;
  readonly erro?: string;
  readonly dica?: string;
  readonly rotuloOculto?: boolean;
  readonly className?: string;
};

export function CampoDeSelecao({
  rotulo,
  valor,
  aoMudar,
  opcoes,
  vazio,
  erro,
  dica,
  rotuloOculto = false,
  className,
}: PropsCampoDeSelecao) {
  const id = useId();
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label
        htmlFor={id}
        className={cn('text-base leading-5 font-semibold text-foreground', rotuloOculto && 'sr-only')}
      >
        {rotulo}
      </label>
      <div className="relative">
        <select
          id={id}
          value={valor}
          aria-invalid={erro !== undefined || undefined}
          aria-describedby={erro === undefined ? undefined : `${id}-erro`}
          onChange={(evento) => {
            aoMudar(evento.target.value);
          }}
          className={cn(
            'h-14 w-full appearance-none truncate rounded-none border-2 bg-card pr-10 pl-3 text-base text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
            erro === undefined ? 'border-input' : 'border-destructive',
          )}
        >
          {vazio === undefined ? null : <option value="">{vazio}</option>}
          {opcoes.map((opcao) => (
            <option key={opcao.valor} value={opcao.valor}>
              {opcao.rotulo}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          size={20}
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
        />
      </div>
      {dica === undefined ? null : <p className="text-base leading-5">{dica}</p>}
      {erro === undefined ? null : (
        <p id={`${id}-erro`} className="text-base leading-5 font-medium text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
