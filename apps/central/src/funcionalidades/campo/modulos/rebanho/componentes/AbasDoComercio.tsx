import { cn } from '@central/ui';
import { useId, type KeyboardEvent, type ReactNode } from 'react';

export type AbaDoComercio = 'compra' | 'venda' | 'abate';

const ABAS: ReadonlyArray<{ readonly id: AbaDoComercio; readonly rotulo: string }> = [
  { id: 'compra', rotulo: 'Compra' },
  { id: 'venda', rotulo: 'Venda' },
  { id: 'abate', rotulo: 'Abate' },
];

export function abaDoValor(valor: string): AbaDoComercio {
  return valor === 'compra' || valor === 'abate' ? valor : 'venda';
}

export type PropsAbasDoComercio = {
  readonly ativa: AbaDoComercio;
  readonly aoMudar: (aba: AbaDoComercio) => void;
  readonly children: ReactNode;
};

function vizinha(ativa: AbaDoComercio, tecla: string): AbaDoComercio | undefined {
  const passo = tecla === 'ArrowRight' ? 1 : tecla === 'ArrowLeft' ? -1 : 0;
  if (passo === 0) return undefined;
  const posicao = ABAS.findIndex(({ id }) => id === ativa);
  return ABAS[(posicao + passo + ABAS.length) % ABAS.length]?.id;
}

export function AbasDoComercio({ ativa, aoMudar, children }: PropsAbasDoComercio) {
  const base = useId();
  const aoTeclar = (evento: KeyboardEvent<HTMLButtonElement>) => {
    const proxima = vizinha(ativa, evento.key);
    if (proxima === undefined) return;
    evento.preventDefault();
    aoMudar(proxima);
    document.getElementById(`${base}-${proxima}`)?.focus();
  };
  return (
    <>
      <div
        role="tablist"
        aria-label="Compra, venda ou abate"
        className="-mx-4 -mt-4 flex border-b border-border bg-card"
      >
        {ABAS.map(({ id, rotulo }) => (
          <button
            key={id}
            id={`${base}-${id}`}
            type="button"
            role="tab"
            aria-selected={id === ativa}
            aria-controls={`${base}-painel`}
            tabIndex={id === ativa ? 0 : -1}
            onClick={() => {
              aoMudar(id);
            }}
            onKeyDown={aoTeclar}
            className={cn(
              'h-13 flex-1 border-b-3 text-base focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground active:bg-secondary',
              id === ativa ? 'border-primary font-semibold' : 'border-transparent',
            )}
          >
            {rotulo}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-painel`} aria-labelledby={`${base}-${ativa}`} className="flex flex-col gap-4">
        {children}
      </div>
    </>
  );
}
