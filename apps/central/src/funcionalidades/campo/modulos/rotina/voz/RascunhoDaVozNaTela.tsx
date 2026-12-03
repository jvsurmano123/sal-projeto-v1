import { Check, FlaskConical } from 'lucide-react';
import { BotaoDeCampo } from '@central/ui';
import type { RascunhoDaVoz } from '@central/aplicacao';

type Props = {
  readonly rascunho: RascunhoDaVoz;
  readonly aoCorrigir: () => void;
  readonly aoConfirmar: () => void;
};

export function RascunhoDaVozNaTela({ rascunho, aoCorrigir, aoConfirmar }: Props) {
  const campos = Object.entries(rascunho.campos);
  return (
    <>
      <section
        aria-label="Rascunho da voz"
        className="flex flex-col gap-2 border-l-3 border-status-info bg-status-info-soft p-3"
      >
        <h2 className="text-lg font-semibold text-status-info">Preenchido pela voz · confira</h2>
        {rascunho.exemplo ? (
          <p className="flex w-fit items-center gap-1.5 rounded-[3px] border border-dashed border-status-estimated bg-status-estimated-soft px-2.5 py-1 text-base font-semibold text-status-estimated">
            <FlaskConical aria-hidden="true" size={16} />
            Dados de exemplo
          </p>
        ) : null}
        <p className="text-base leading-6 italic">{`“${rascunho.transcricao}”`}</p>
      </section>
      {campos.length === 0 ? null : (
        <dl className="flex flex-col gap-2">
          {campos.map(([nome, valor]) => (
            <div key={nome} className="flex flex-col gap-1 border-l-3 border-status-info bg-status-info-soft p-3">
              <dt className="text-base font-semibold">{nome}</dt>
              <dd className="text-base">{valor}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={aoCorrigir}
          className="min-h-18 min-w-0 flex-1 border-2 border-foreground bg-card text-xl font-semibold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:bg-secondary"
        >
          Corrigir
        </button>
        <BotaoDeCampo
          className="min-w-0 flex-1"
          onClick={aoConfirmar}
          {...(rascunho.exemplo ? { oQueFalta: 'Exemplo · não lança nada' } : {})}
        >
          <Check aria-hidden="true" size={24} strokeWidth={2.5} />
          Confirmar
        </BotaoDeCampo>
      </div>
    </>
  );
}
