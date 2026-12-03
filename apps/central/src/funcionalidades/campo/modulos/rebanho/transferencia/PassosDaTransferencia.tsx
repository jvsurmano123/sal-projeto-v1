import { cn } from '@central/ui';
import { Check } from 'lucide-react';
import type { PassoDaTransferencia } from './estadoDaTransferencia.ts';

const PASSOS: ReadonlyArray<{ readonly id: PassoDaTransferencia; readonly rotulo: string; readonly dica: string }> = [
  { id: 'origem', rotulo: 'Origem', dica: 'Escolha o lote que vai sair' },
  { id: 'destino', rotulo: 'Destino', dica: 'Defina para onde o lote vai' },
  { id: 'revisao', rotulo: 'Revisão', dica: 'Confira antes de salvar' },
];

export function PassosDaTransferencia({ passo }: { readonly passo: PassoDaTransferencia }) {
  const atual = PASSOS.findIndex(({ id }) => id === passo);
  const dica = PASSOS[atual]?.dica ?? '';
  return (
    <div className="flex flex-col gap-2">
      <ol aria-label="Etapas da transferência" className="flex items-center gap-2">
        {PASSOS.map(({ id, rotulo }, posicao) => {
          const feito = posicao < atual;
          const ativo = posicao === atual;
          return (
            <li
              key={id}
              {...(ativo ? { 'aria-current': 'step' as const } : {})}
              className="flex items-center gap-2 text-base leading-5"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-8 items-center justify-center rounded-full border-2 text-base font-semibold',
                  feito || ativo ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card',
                )}
              >
                {feito ? <Check size={18} strokeWidth={3} /> : posicao + 1}
              </span>
              <span className={cn(ativo && 'font-semibold')}>{rotulo}</span>
              {posicao < PASSOS.length - 1 ? <span aria-hidden="true" className="h-0.5 w-4 bg-border" /> : null}
            </li>
          );
        })}
      </ol>
      <p aria-live="polite" className="text-base leading-6">
        {dica}
      </p>
    </div>
  );
}
