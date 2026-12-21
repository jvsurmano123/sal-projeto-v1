import { ChevronLeft, CircleHelp } from 'lucide-react';
import type { ReactNode } from 'react';

export const noPaper = '03 · Campo/T-511 · Distribuição · lançar · celular/Cabeçalho de tela do campo' as const;

export type PropsCabecalhoDeTela = {
  readonly titulo: string;
  readonly subtitulo?: string;
  readonly aoVoltar: () => void;
  readonly aoAbrirComoFazer?: () => void;
  readonly acao?: ReactNode;
};

const BOTAO_DE_48 =
  'flex size-12 shrink-0 items-center justify-center rounded-none text-foreground focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground active:bg-secondary';

export function CabecalhoDeTela({ titulo, subtitulo, aoVoltar, aoAbrirComoFazer, acao }: PropsCabecalhoDeTela) {
  return (
    <header className="flex min-h-15 shrink-0 items-center gap-1 border-b-2 border-foreground bg-card pr-2 pl-1 pt-[env(safe-area-inset-top)] font-body">
      <button type="button" aria-label="Voltar" onClick={aoVoltar} className={BOTAO_DE_48}>
        <ChevronLeft aria-hidden="true" size={24} strokeWidth={2.5} />
      </button>
      <div id="titulo-tela" tabIndex={-1} className="flex min-w-0 grow flex-col">
        <h1 className="font-body text-lg leading-5.5 font-semibold text-foreground">{titulo}</h1>
        {subtitulo === undefined ? null : <p className="text-base leading-4.5 text-foreground">{subtitulo}</p>}
      </div>
      {acao}
      {aoAbrirComoFazer === undefined ? null : (
        <button type="button" aria-label="Como fazer" onClick={aoAbrirComoFazer} className={BOTAO_DE_48}>
          <CircleHelp aria-hidden="true" size={24} strokeWidth={2} />
        </button>
      )}
    </header>
  );
}
