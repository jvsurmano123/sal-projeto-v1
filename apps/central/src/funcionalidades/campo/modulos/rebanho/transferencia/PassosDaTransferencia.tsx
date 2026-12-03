import { cn } from '@central/ui';
import { Check } from 'lucide-react';
import type { PassoDaTransferencia } from './estadoDaTransferencia.ts';

const PASSOS: ReadonlyArray<{ readonly id: PassoDaTransferencia; readonly rotulo: string; readonly dica: string }> = [
  { id: 'origem', rotulo: 'Origem', dica: 'Escolha o pasto de origem' },
  { id: 'destino', rotulo: 'Destino', dica: 'Defina para onde o lote vai' },
  { id: 'revisao', rotulo: 'Revisão', dica: '' },
];

type PropsMarca = { readonly feito: boolean; readonly ativo: boolean; readonly posicao: number };

function Marca({ feito, ativo, posicao }: PropsMarca) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-full text-base font-bold',
        feito && 'bg-status-ok text-primary-foreground',
        ativo && 'bg-primary text-primary-foreground',
        !feito && !ativo && 'border-2 border-input bg-card',
      )}
    >
      {feito ? <Check size={14} strokeWidth={3} /> : posicao + 1}
    </span>
  );
}

export function PassosDaTransferencia({ passo }: { readonly passo: PassoDaTransferencia }) {
  const atual = PASSOS.findIndex(({ id }) => id === passo);
  const dica = PASSOS[atual]?.dica ?? '';
  return (
    <div className="-mx-4 -mt-4 flex flex-col gap-2 border-b border-border bg-card px-4 py-3.5">
      <ol aria-label="Etapas da transferência" className="flex items-center gap-1.5">
        {PASSOS.map(({ id, rotulo }, posicao) => {
          const feito = posicao < atual;
          const ativo = posicao === atual;
          return (
            <li
              key={id}
              {...(ativo ? { 'aria-current': 'step' as const } : {})}
              className={cn('flex items-center gap-1.5 text-base leading-5', posicao > 0 && 'grow')}
            >
              {posicao > 0 ? (
                <span
                  aria-hidden="true"
                  className={cn('h-0.5 grow', posicao <= atual ? 'bg-status-ok' : 'bg-border')}
                />
              ) : null}
              <Marca feito={feito} ativo={ativo} posicao={posicao} />
              <span className={cn(ativo && 'font-semibold')}>{rotulo}</span>
            </li>
          );
        })}
      </ol>
      {dica === '' ? null : (
        <p aria-live="polite" className="text-base leading-5">
          {dica}
        </p>
      )}
    </div>
  );
}
