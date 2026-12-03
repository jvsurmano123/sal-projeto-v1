import { cn } from '@central/ui';
import { useId } from 'react';

export type AspectoDoNumero = 'padrao' | 'cheio' | 'vazio';

export type EstiloDoRotulo = 'forte' | 'leve' | 'oculto';

export type TamanhoDoNumero = 'padrao' | 'compacto';

export type PropsNumeroDoCampo = {
  readonly rotulo: string;
  readonly unidade: string;
  readonly valor: string;
  readonly aoMudar: (texto: string) => void;
  readonly inputMode?: 'decimal' | 'numeric';
  readonly placeholder?: string;
  readonly erro?: string | undefined;
  readonly estiloDoRotulo?: EstiloDoRotulo;
  readonly tamanho?: TamanhoDoNumero;
  readonly aspecto?: AspectoDoNumero;
};

const BORDA: Readonly<Record<AspectoDoNumero, string>> = {
  padrao: 'border-input',
  cheio: 'border-foreground',
  vazio: 'border-dashed border-input',
};

const ROTULO: Readonly<Record<EstiloDoRotulo, string>> = {
  forte: 'font-semibold',
  leve: 'font-normal',
  oculto: 'sr-only',
};

const CAIXA: Readonly<Record<TamanhoDoNumero, string>> = { padrao: 'h-14', compacto: 'h-13' };

const VALOR: Readonly<Record<TamanhoDoNumero, string>> = { padrao: 'px-3 text-xl', compacto: 'px-2 text-lg' };

function Erro({ id, texto }: { readonly id: string; readonly texto: string | undefined }) {
  if (texto === undefined) return null;
  return (
    <p id={`${id}-erro`} className="text-base leading-5 font-medium text-destructive">
      {texto}
    </p>
  );
}

export function NumeroDoCampo(props: PropsNumeroDoCampo) {
  const { rotulo, unidade, valor, aoMudar, erro, inputMode = 'decimal', placeholder } = props;
  const { estiloDoRotulo = 'forte', tamanho = 'padrao', aspecto = 'padrao' } = props;
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={cn('text-base leading-5', ROTULO[estiloDoRotulo])}>
        {rotulo}
      </label>
      <div
        className={cn(
          'flex border-2 bg-card focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-foreground',
          CAIXA[tamanho],
          erro === undefined ? BORDA[aspecto] : 'border-destructive',
        )}
      >
        <input
          id={id}
          type="text"
          inputMode={inputMode}
          value={valor}
          placeholder={placeholder}
          aria-invalid={erro === undefined ? undefined : true}
          aria-describedby={erro === undefined ? undefined : `${id}-erro`}
          onChange={(evento) => {
            aoMudar(evento.target.value);
          }}
          className={cn(
            'w-full min-w-0 grow text-right font-semibold text-foreground tabular-nums outline-none placeholder:font-normal placeholder:text-muted-foreground',
            VALOR[tamanho],
          )}
        />
        <span className="flex shrink-0 items-center bg-secondary px-3 text-base">{unidade}</span>
      </div>
      <Erro id={id} texto={erro} />
    </div>
  );
}
