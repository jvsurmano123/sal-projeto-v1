import { useId, type ComponentProps } from 'react';

export type TipoDoCodigo = 'autenticador' | 'reserva';

export type ExibicaoDoRotulo = 'visivel' | 'so_leitor_de_tela';

const PROPRIEDADES_DO_TIPO: Record<TipoDoCodigo, ComponentProps<'input'>> = {
  autenticador: { inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 7, placeholder: '000 000' },
  reserva: { autoCapitalize: 'characters', autoComplete: 'off', maxLength: 11, placeholder: 'XXXXX-XXXXX' },
};

export function CampoDoCodigo(props: {
  readonly tipo: TipoDoCodigo;
  readonly rotulo: string;
  readonly exibicaoDoRotulo: ExibicaoDoRotulo;
  readonly valor: string;
  readonly erro: string | undefined;
  readonly aoMudar: (valor: string) => void;
}) {
  const id = useId();
  const idDoErro = `${id}-erro`;
  const caixa = props.erro === undefined ? 'border border-input' : 'border-2 border-destructive';

  return (
    <div className="flex flex-col gap-1.5 font-body">
      <label
        htmlFor={id}
        className={props.exibicaoDoRotulo === 'visivel' ? 'text-sm leading-5 font-medium text-foreground' : 'sr-only'}
      >
        {props.rotulo}
      </label>
      <input
        {...PROPRIEDADES_DO_TIPO[props.tipo]}
        id={id}
        type="text"
        spellCheck={false}
        value={props.valor}
        aria-invalid={props.erro !== undefined || undefined}
        aria-describedby={props.erro === undefined ? undefined : idDoErro}
        onChange={(evento) => {
          props.aoMudar(evento.target.value);
        }}
        className={`h-14 w-full shrink-0 bg-card px-3.5 text-center text-2xl leading-[30px] font-semibold tracking-[0.3em] text-foreground tabular-nums uppercase outline-none placeholder:text-muted-foreground/60 focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${caixa}`}
      />
      {props.erro === undefined ? null : (
        <p id={idDoErro} className="text-rotulo text-destructive">
          {props.erro}
        </p>
      )}
    </div>
  );
}
