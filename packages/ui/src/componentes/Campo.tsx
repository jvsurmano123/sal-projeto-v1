import { useId, type ComponentProps, type MouseEvent } from 'react';

import { cn } from './cn';

export const noPaper = '06 · Componentes · Base/Campos' as const;

export const TEXTO_VALOR_ESTIMADO = 'Valor estimado';

type AtributosDoCampo = Omit<ComponentProps<'input'>, 'children' | 'type' | 'size'>;

export type PropsCampoDeTexto = AtributosDoCampo & {
  readonly rotulo: string;
  readonly erro?: string | undefined;
  readonly type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';
};

export type PropsNumeroComUnidade = Omit<AtributosDoCampo, 'inputMode'> & {
  readonly rotulo: string;
  readonly unidade: string;
  readonly erro?: string | undefined;
  readonly estimado?: boolean | undefined;
  readonly inputMode?: 'decimal' | 'numeric';
};

type EstadoDaCaixa = 'padrao' | 'erro' | 'estimado' | 'desabilitado';

type Situacao = {
  readonly erro: string | undefined;
  readonly estimado: boolean | undefined;
  readonly disabled: boolean | undefined;
};

const GRUPO = 'flex flex-col gap-1.5 font-body';

const ROTULO = 'text-rotulo font-medium text-foreground';

const MENSAGEM_DE_ERRO = 'text-rotulo text-destructive';

const TEXTO_DO_VALOR = 'text-sm leading-4.5 text-foreground placeholder:text-muted-foreground';

const CAIXA_DO_NUMERO =
  'flex h-10 w-full items-stretch rounded-none transition-colors duration-100 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring has-focus-visible:not-has-aria-invalid:border-foreground';

const VALOR_DO_NUMERO =
  'h-full min-w-0 bg-transparent text-right tabular-nums outline-none focus-visible:outline-none disabled:cursor-not-allowed disabled:text-muted-foreground';

const UNIDADE = 'flex shrink-0 items-center px-3 text-rotulo whitespace-nowrap text-muted-foreground';

const ESTILO_DA_CAIXA: Record<EstadoDaCaixa, string> = {
  padrao: 'border border-input bg-card',
  erro: 'border-2 border-destructive bg-card',
  estimado: 'border border-dashed border-muted-foreground bg-secondary',
  desabilitado: 'cursor-not-allowed border border-border bg-secondary',
};

const ESTILO_DA_UNIDADE: Record<EstadoDaCaixa, string> = {
  padrao: 'border-l border-border bg-secondary',
  erro: 'bg-secondary',
  estimado: '',
  desabilitado: 'border-l border-border',
};

function estadoDaCaixa({ erro, estimado, disabled }: Situacao): EstadoDaCaixa {
  if (disabled) return 'desabilitado';
  if (erro !== undefined) return 'erro';
  if (estimado) return 'estimado';
  return 'padrao';
}

function idsDoCampo(id: string) {
  return { erro: `${id}-erro`, unidade: `${id}-unidade`, estimado: `${id}-estimado` };
}

function juntarDescricoes(...ids: ReadonlyArray<string | false | undefined>) {
  const presentes = ids.filter((id): id is string => typeof id === 'string' && id.length > 0);
  return presentes.length > 0 ? presentes.join(' ') : undefined;
}

function focarOValor(evento: MouseEvent<HTMLDivElement>) {
  evento.currentTarget.querySelector('input')?.focus();
}

function MensagemDeErro({ id, erro }: { readonly id: string; readonly erro: string | undefined }) {
  if (erro === undefined) return null;
  return (
    <p id={id} className={MENSAGEM_DE_ERRO}>
      {erro}
    </p>
  );
}

export function CampoDeTexto(props: PropsCampoDeTexto) {
  const { rotulo, erro, id, className, type = 'text', disabled, ...resto } = props;
  const idGerado = useId();
  const idDoCampo = id ?? idGerado;
  const ids = idsDoCampo(idDoCampo);
  const estado = estadoDaCaixa({ erro, estimado: false, disabled });

  return (
    <div className={cn(GRUPO, disabled && 'opacity-55', className)}>
      <label htmlFor={idDoCampo} className={ROTULO}>
        {rotulo}
      </label>
      <input
        {...resto}
        id={idDoCampo}
        type={type}
        disabled={disabled}
        aria-invalid={erro !== undefined || undefined}
        aria-describedby={juntarDescricoes(resto['aria-describedby'], erro !== undefined && ids.erro)}
        className={cn(
          'h-10 w-full min-w-0 rounded-none px-3 transition-colors duration-100 focus-visible:not-aria-invalid:border-foreground disabled:text-muted-foreground',
          TEXTO_DO_VALOR,
          ESTILO_DA_CAIXA[estado],
        )}
      />
      <MensagemDeErro id={ids.erro} erro={erro} />
    </div>
  );
}

type DescricoesDoNumero = {
  readonly ids: ReturnType<typeof idsDoCampo>;
  readonly estimado: boolean;
  readonly erro: string | undefined;
  readonly externa: string | undefined;
};

function descricaoDoNumero({ ids, estimado, erro, externa }: DescricoesDoNumero) {
  return juntarDescricoes(ids.unidade, estimado && ids.estimado, externa, erro !== undefined && ids.erro);
}

function SinalDeEstimado() {
  return (
    <span aria-hidden className={cn(TEXTO_DO_VALOR, 'shrink-0')}>
      ≈
    </span>
  );
}

function DescricaoDeEstimado({ id }: { readonly id: string }) {
  return (
    <span id={id} className="sr-only">
      {TEXTO_VALOR_ESTIMADO}
    </span>
  );
}

export function NumeroComUnidade(props: PropsNumeroComUnidade) {
  const { rotulo, unidade, erro, estimado, id, className, inputMode = 'decimal', disabled, ...resto } = props;
  const idGerado = useId();
  const idDoCampo = id ?? idGerado;
  const ids = idsDoCampo(idDoCampo);
  const estado = estadoDaCaixa({ erro, estimado, disabled });
  const mostrarEstimado = estimado === true;
  const descricao = descricaoDoNumero({ ids, estimado: mostrarEstimado, erro, externa: resto['aria-describedby'] });

  return (
    <div className={cn(GRUPO, disabled && 'opacity-55', className)}>
      <label htmlFor={idDoCampo} className={ROTULO}>
        {rotulo}
      </label>
      <div aria-disabled={disabled || undefined} className={cn(CAIXA_DO_NUMERO, ESTILO_DA_CAIXA[estado])}>
        <div onClick={focarOValor} className="flex min-w-0 flex-1 cursor-text items-center justify-end gap-1 px-3">
          {mostrarEstimado ? <SinalDeEstimado /> : null}
          <input
            {...resto}
            id={idDoCampo}
            type="text"
            inputMode={inputMode}
            disabled={disabled}
            aria-invalid={erro !== undefined || undefined}
            aria-describedby={descricao}
            className={cn(VALOR_DO_NUMERO, TEXTO_DO_VALOR, mostrarEstimado ? 'field-sizing-content' : 'w-full')}
          />
        </div>
        <span id={ids.unidade} className={cn(UNIDADE, ESTILO_DA_UNIDADE[estado])}>
          {unidade}
        </span>
      </div>
      {mostrarEstimado ? <DescricaoDeEstimado id={ids.estimado} /> : null}
      <MensagemDeErro id={ids.erro} erro={erro} />
    </div>
  );
}
