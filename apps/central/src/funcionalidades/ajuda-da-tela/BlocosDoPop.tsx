import type { BlocoDoProcedimento } from '@central/dominio';

export type Densidade = 'escritorio' | 'campo';

type BlocoNumerado = { readonly bloco: BlocoDoProcedimento; readonly passo: number };

function numerar(blocos: ReadonlyArray<BlocoDoProcedimento>): ReadonlyArray<BlocoNumerado> {
  return blocos.reduce<ReadonlyArray<BlocoNumerado>>((numerados, bloco) => {
    const anterior = numerados.at(-1)?.passo ?? 0;
    return [...numerados, { bloco, passo: bloco.tipo === 'passo' ? anterior + 1 : anterior }];
  }, []);
}

const TEXTO: Record<Densidade, string> = {
  escritorio: 'text-sm leading-5',
  campo: 'text-base leading-6',
};

function FotoDoPasso({ foto, texto }: { readonly foto: string; readonly texto: string }) {
  if (foto.trim() === '') return null;
  if (foto.startsWith('https://')) {
    return <img src={foto} alt={`Foto do passo: ${texto}`} loading="lazy" className="max-h-60 w-full object-cover" />;
  }
  return <p className="bg-secondary p-2 text-xs leading-4 text-muted-foreground">{`Foto: ${foto}`}</p>;
}

function Passo(props: { readonly bloco: BlocoNumerado; readonly densidade: Densidade }) {
  const { bloco, passo } = props.bloco;
  if (bloco.tipo !== 'passo') return null;
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-sm font-semibold text-background tabular-nums"
      >
        {passo}
      </span>
      <div className={`flex min-w-0 flex-col gap-2 ${TEXTO[props.densidade]}`}>
        <p>
          <span className="sr-only">{`Passo ${String(passo)}: `}</span>
          {bloco.texto}
        </p>
        <FotoDoPasso foto={bloco.foto} texto={bloco.texto} />
      </div>
    </li>
  );
}

function Bloco(props: { readonly numerado: BlocoNumerado; readonly densidade: Densidade }) {
  const { bloco } = props.numerado;
  if (bloco.tipo === 'atencao') {
    return (
      <li
        className={`border-l-3 border-status-warning bg-status-warning-soft p-3 text-foreground ${TEXTO[props.densidade]}`}
      >
        {bloco.texto}
      </li>
    );
  }
  if (bloco.tipo === 'texto') return <li className={TEXTO[props.densidade]}>{bloco.texto}</li>;
  return <Passo bloco={props.numerado} densidade={props.densidade} />;
}

export function BlocosDoPop(props: {
  readonly blocos: ReadonlyArray<BlocoDoProcedimento>;
  readonly densidade: Densidade;
}) {
  return (
    <ul className="flex list-none flex-col gap-3">
      {numerar(props.blocos).map((numerado, indice) => (
        <Bloco key={`${String(indice)}-${numerado.bloco.tipo}`} numerado={numerado} densidade={props.densidade} />
      ))}
    </ul>
  );
}
