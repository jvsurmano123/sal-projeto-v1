import { Check, Play, WifiOff } from 'lucide-react';
import type { GuiaDeExemplo } from './guias.ts';

export function VideoDoGuia({ duracao }: { readonly duracao: string }) {
  return (
    <div
      role="img"
      aria-label={`Vídeo de exemplo, ${duracao}`}
      className="relative flex h-45 shrink-0 items-center justify-center bg-foreground"
    >
      <span className="flex size-16 items-center justify-center rounded-full bg-card text-foreground">
        <Play aria-hidden="true" size={28} fill="currentColor" />
      </span>
      <span className="absolute right-2 bottom-2 bg-card px-1.5 py-0.5 text-base leading-5 font-semibold tabular-nums">
        {duracao}
      </span>
    </div>
  );
}

type BlocoDaFicha = NonNullable<GuiaDeExemplo['blocos']>[number];
type BlocoNumerado = { readonly bloco: BlocoDaFicha; readonly passo: number };

function numerarBlocos(blocos: ReadonlyArray<BlocoDaFicha>): ReadonlyArray<BlocoNumerado> {
  return blocos.reduce<{ readonly itens: ReadonlyArray<BlocoNumerado>; readonly passo: number }>(
    (atual, bloco) => {
      const passo = bloco.tipo === 'passo' ? atual.passo + 1 : atual.passo;
      return { itens: [...atual.itens, { bloco, passo }], passo };
    },
    { itens: [], passo: 0 },
  ).itens;
}

function BlocosDoProcedimento({ blocos }: { readonly blocos: ReadonlyArray<BlocoDaFicha> }) {
  return (
    <div className="flex flex-col gap-3">
      {numerarBlocos(blocos).map(({ bloco, passo }, indice) => {
        if (bloco.tipo === 'atencao')
          return (
            <p
              key={`${String(indice)}-atencao`}
              className="border-l-3 border-status-warning bg-status-warning-soft p-3 text-base leading-5.5"
            >
              {bloco.texto}
            </p>
          );
        if (bloco.tipo === 'texto')
          return (
            <p key={`${String(indice)}-texto`} className="text-base leading-5.5">
              {bloco.texto}
            </p>
          );
        return (
          <p key={`${String(indice)}-passo`} className="text-base leading-5.5">
            <span className="font-bold">{`${String(passo)}.`}</span>
            {` ${bloco.texto}`}
          </p>
        );
      })}
    </div>
  );
}

export function PassosDoGuia({ guia }: { readonly guia: GuiaDeExemplo }) {
  return (
    <section aria-label={guia.titulo} className="flex flex-col gap-3.5">
      <h2 className="font-display text-titulo-2 font-semibold">{guia.titulo}</h2>
      {guia.blocos === undefined ? (
        <ol className="flex flex-col gap-2.5">
          {guia.passos.map((passo, indice) => (
            <li key={passo} className="text-base leading-5.5">
              <span className="font-bold">{`${String(indice + 1)}.`}</span>
              {` ${passo}`}
            </li>
          ))}
        </ol>
      ) : (
        <BlocosDoProcedimento blocos={guia.blocos} />
      )}
    </section>
  );
}

type PropsDaMarca = { readonly marcado: boolean; readonly aoAlternar: () => void };

export function MarcaDeLeitura({ marcado, aoAlternar }: PropsDaMarca) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={marcado}
      onClick={aoAlternar}
      className="flex min-h-16 items-center gap-3 border-2 border-foreground bg-card px-3.5 py-3 text-left focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-primary active:bg-secondary"
    >
      <span
        aria-hidden="true"
        className="flex size-7 shrink-0 items-center justify-center border-2 border-foreground bg-card data-[marcado=true]:bg-primary data-[marcado=true]:text-primary-foreground"
        data-marcado={marcado}
      >
        {marcado ? <Check size={18} strokeWidth={3} /> : null}
      </span>
      <span className="text-lg leading-5.5 font-semibold">Li e entendi</span>
    </button>
  );
}

export function EstadoSemSinal() {
  return (
    <section role="status" className="flex flex-col gap-2.5 border-2 border-dashed border-input bg-card p-4">
      <p className="text-base font-semibold tracking-widest uppercase">Estado sem sinal</p>
      <p className="flex items-center gap-2.5 text-lg leading-5.5 font-semibold">
        <WifiOff aria-hidden="true" size={22} className="shrink-0 text-status-offline" />
        &quot;Como fazer&quot; precisa de sinal
      </p>
      <p className="text-base leading-5">
        Os vídeos e fotos não ficam no aparelho. Pode lançar normalmente; abra o passo a passo quando tiver sinal.
      </p>
    </section>
  );
}
