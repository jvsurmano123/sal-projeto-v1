import { useId } from 'react';
import { AvisoDoLimite } from '../../../componentes/AvisoDoLimite.tsx';
import { marcasDoLimite } from '../../../componentes/limiteDoTexto.ts';
import { ROTULO_DE_CAMPO } from './classes.ts';

const LINHAS = 3;

type Props = { readonly rotulo: string; readonly valor: string; readonly aoMudar: (valor: string) => void };

export function CaixaDeTextoLongo({ rotulo, valor, aoMudar }: Props) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={ROTULO_DE_CAMPO}>
        {rotulo}
      </label>
      <textarea
        id={id}
        rows={LINHAS}
        {...marcasDoLimite(id, valor)}
        value={valor}
        onChange={({ target }) => {
          aoMudar(target.value);
        }}
        className="w-full rounded-none border-2 border-input bg-card p-3 text-base text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground aria-invalid:border-destructive"
      />
      <AvisoDoLimite campoId={id} texto={valor} />
    </div>
  );
}
