import { CircleX } from 'lucide-react';

export type TelaDeErroProps = {
  readonly aoTentarDeNovo: () => void;
  readonly codigo?: string | undefined;
};

export function TelaDeErro({ aoTentarDeNovo, codigo }: TelaDeErroProps) {
  return (
    <section role="alert" className="flex w-full max-w-2xl flex-col gap-3">
      <div className="flex gap-3 border-l-[3px] border-status-danger bg-status-danger-soft p-4">
        <CircleX aria-hidden className="size-5 shrink-0 text-status-danger" />
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold text-foreground">Não foi possível abrir esta tela</h2>
          <p className="text-rotulo text-foreground">Algo deu errado ao carregar. Nada que você lançou foi perdido.</p>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={aoTentarDeNovo}
          className="inline-flex h-10 items-center rounded-none bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Tentar de novo
        </button>
      </div>
      {codigo === undefined ? null : <p className="text-xs text-muted-foreground">Código para o suporte: {codigo}</p>}
    </section>
  );
}
