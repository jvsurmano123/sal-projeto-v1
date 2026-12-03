import type { LoteDoCampo, PacoteDoCampo } from '@central/dominio';
import { cabecasDoLote } from '@central/dominio';
import { cn } from '@central/ui';
import { numero } from '../../../componentes/formatos.ts';
import { nomeDoPasto } from '../apoioDoRebanho.ts';

export type PropsPassoOrigem = {
  readonly foto: PacoteDoCampo;
  readonly lotes: ReadonlyArray<LoteDoCampo>;
  readonly loteId: string;
  readonly aoEscolher: (loteId: string) => void;
};

export function PassoOrigem({ foto, lotes, loteId, aoEscolher }: PropsPassoOrigem) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-2 text-lg leading-6 font-semibold">Qual lote vai sair?</legend>
      {lotes.map((lote) => (
        <label
          key={lote.id}
          className={cn(
            'flex min-h-16 cursor-pointer items-center gap-3 border-2 bg-card px-3 py-2 text-base leading-5',
            lote.id === loteId ? 'border-primary' : 'border-input',
          )}
        >
          <input
            type="radio"
            name="lote-de-origem"
            checked={lote.id === loteId}
            onChange={() => {
              aoEscolher(lote.id);
            }}
            className="size-6 accent-primary"
          />
          <span className="flex flex-col">
            <span className="font-semibold">{lote.nome}</span>
            <span>{`${nomeDoPasto(foto, lote.pastoId)} · ${numero(cabecasDoLote(lote))} cab`}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
