import { cn } from '@central/ui';
import { useId } from 'react';
import { AvisoDoLimite } from '../../../componentes/AvisoDoLimite.tsx';
import { marcasDoLimite } from '../../../componentes/limiteDoTexto.ts';

export type PropsTextoDoCampo = {
  readonly rotulo: string;
  readonly complemento?: string;
  readonly valor: string;
  readonly aoMudar: (texto: string) => void;
  readonly placeholder?: string;
  readonly dica?: string;
  readonly rotuloOculto?: boolean;
};

export function TextoDoCampo({
  rotulo,
  complemento,
  valor,
  aoMudar,
  placeholder,
  dica,
  rotuloOculto = false,
}: PropsTextoDoCampo) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={cn('text-base leading-5 font-semibold', rotuloOculto && 'sr-only')}>
        {rotulo}
        {complemento === undefined ? null : <span className="font-normal">{` ${complemento}`}</span>}
      </label>
      <input
        id={id}
        type="text"
        {...marcasDoLimite(id, valor)}
        value={valor}
        placeholder={placeholder}
        onChange={(evento) => {
          aoMudar(evento.target.value);
        }}
        className="h-14 w-full rounded-none border-2 border-input aria-invalid:border-destructive bg-card px-3.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      />
      <AvisoDoLimite campoId={id} texto={valor} />
      {dica === undefined ? null : <p className="text-base leading-5">{dica}</p>}
    </div>
  );
}
