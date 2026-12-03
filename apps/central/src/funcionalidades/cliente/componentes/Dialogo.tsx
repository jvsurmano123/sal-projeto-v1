import { X } from 'lucide-react';
import { BotaoIcone, cn } from '@central/ui';
import { useId, type ReactNode } from 'react';
import { useFocoPreso } from './useFocoPreso.ts';

type FormaDoDialogo = 'modal' | 'gaveta';

const FUNDO: Record<FormaDoDialogo, string> = {
  modal: 'items-center justify-center p-4',
  gaveta: 'items-end justify-end lg:items-stretch',
};

const CAIXA: Record<FormaDoDialogo, string> = {
  modal: 'max-h-full w-full max-w-[640px]',
  gaveta: 'max-h-[90dvh] w-full lg:max-h-none lg:w-[480px]',
};

export function Dialogo(props: {
  readonly forma: FormaDoDialogo;
  readonly sobretitulo?: string;
  readonly titulo: string;
  readonly aoFechar: () => void;
  readonly rodape?: ReactNode;
  readonly children: ReactNode;
}) {
  const caixa = useFocoPreso(props.aoFechar);
  const idDoTitulo = useId();
  return (
    <div className={cn('fixed inset-0 z-50 flex bg-veu', FUNDO[props.forma])}>
      <div
        ref={caixa}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idDoTitulo}
        className={cn('flex flex-col bg-card font-body text-foreground shadow-sobreposta', CAIXA[props.forma])}
      >
        <header className="flex items-start justify-between gap-4 border-b border-border p-6">
          <div className="flex flex-col gap-1">
            {props.sobretitulo === undefined ? null : (
              <p className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
                {props.sobretitulo}
              </p>
            )}
            <h2 id={idDoTitulo} className="font-display text-titulo-2 font-semibold">
              {props.titulo}
            </h2>
          </div>
          <BotaoIcone icone={X} aria-label="Fechar" onClick={props.aoFechar} />
        </header>
        <div className="flex min-h-0 grow flex-col gap-4 overflow-y-auto p-6">{props.children}</div>
        {props.rodape === undefined ? null : (
          <footer className="flex flex-wrap justify-end gap-2 border-t border-border bg-secondary px-6 py-4">
            {props.rodape}
          </footer>
        )}
      </div>
    </div>
  );
}
