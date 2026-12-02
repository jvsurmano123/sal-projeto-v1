import type { Epoca } from '@central/dominio';
import { EPOCAS } from '../exibicao.ts';

export function AlternanciaDaEpoca({
  epoca,
  aoMudar,
}: {
  readonly epoca: Epoca;
  readonly aoMudar: (epoca: Epoca) => void;
}) {
  return (
    <div role="group" aria-label="Época" className="flex border border-input">
      {EPOCAS.map((opcao) => {
        const ativa = opcao.id === epoca;
        return (
          <button
            key={opcao.id}
            type="button"
            aria-pressed={ativa}
            onClick={() => {
              aoMudar(opcao.id);
            }}
            className={`flex h-10 items-center px-4 font-body text-sm leading-[18px] transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${ativa ? 'bg-foreground font-semibold text-background' : 'bg-card font-medium text-foreground hover:bg-secondary'}`}
          >
            {opcao.rotulo}
          </button>
        );
      })}
    </div>
  );
}
