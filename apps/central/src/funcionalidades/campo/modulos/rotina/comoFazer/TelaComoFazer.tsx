import { BookOpen, FlaskConical, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { TelaDoCampo } from '../../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { GUIAS_DE_EXEMPLO } from './guias.ts';

export const prancheta = 'T-591' as const;

export function TelaComoFazer() {
  const { online } = useFazendaNoCampo();
  const [aberto, setAberto] = useState<string | null>(null);
  const guia = GUIAS_DE_EXEMPLO.find(({ id }) => id === aberto);
  return (
    <TelaDoCampo titulo="Como fazer">
      <p className="flex w-fit items-center gap-1.5 rounded-[3px] border border-dashed border-status-estimated bg-status-estimated-soft px-2.5 py-1 text-base font-semibold text-status-estimated">
        <FlaskConical aria-hidden="true" size={16} />
        Dados de exemplo
      </p>
      {online ? null : (
        <p
          role="status"
          className="flex items-start gap-2 border-l-3 border-status-offline bg-status-offline-soft p-3 text-base font-semibold"
        >
          <WifiOff aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
          Sem sinal: os guias precisam de internet. Tente de novo quando conectar.
        </p>
      )}
      <ul aria-label="Guias" className="flex flex-col gap-2">
        {GUIAS_DE_EXEMPLO.map(({ id, titulo, duracao }) => (
          <li key={id}>
            <button
              type="button"
              disabled={!online}
              aria-expanded={aberto === id}
              onClick={() => {
                setAberto(aberto === id ? null : id);
              }}
              className="flex min-h-18 w-full items-center gap-3 border-2 border-foreground bg-card px-3 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary disabled:cursor-not-allowed disabled:border-dashed disabled:border-input disabled:bg-secondary"
            >
              <BookOpen aria-hidden="true" size={24} className="shrink-0" />
              <span className="flex min-w-0 grow flex-col">
                <span className="text-lg leading-6 font-semibold">{titulo}</span>
                <span className="text-base">{online ? duracao : 'só online'}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {guia === undefined || !online ? null : (
        <section aria-label={guia.titulo} className="flex flex-col gap-2 border-2 border-border bg-card p-3">
          <h2 className="text-lg font-semibold">{guia.titulo}</h2>
          <ol className="list-decimal space-y-2 pl-6 text-base leading-6">
            {guia.passos.map((passo) => (
              <li key={passo}>{passo}</li>
            ))}
          </ol>
        </section>
      )}
    </TelaDoCampo>
  );
}
