import type { CausaDeMorte } from '@central/dominio';
import { cn } from '@central/ui';

export type PropsCausasDaMorte = {
  readonly causas: ReadonlyArray<CausaDeMorte>;
  readonly causaId: string;
  readonly aoEscolher: (causaId: string) => void;
};

export function CausasDaMorte({ causas, causaId, aoEscolher }: PropsCausasDaMorte) {
  return (
    <div role="radiogroup" aria-label="Causa" className="flex flex-wrap gap-2">
      {causas.map((causa) => {
        const escolhida = causa.id === causaId;
        return (
          <button
            key={causa.id}
            type="button"
            role="radio"
            aria-checked={escolhida}
            onClick={() => {
              aoEscolher(causa.id);
            }}
            className={cn(
              'h-12 px-3.5 text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground',
              escolhida ? 'bg-foreground text-background' : 'border-2 border-input bg-card text-foreground',
            )}
          >
            {escolhida ? `${causa.nome} ✓` : causa.nome}
          </button>
        );
      })}
    </div>
  );
}
