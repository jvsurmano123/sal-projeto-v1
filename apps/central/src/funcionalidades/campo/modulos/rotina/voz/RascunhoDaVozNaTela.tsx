import { BotaoDeCampo } from '@central/ui';
import type { RascunhoDaVoz } from '@central/aplicacao';
import { Check, FlaskConical, Play } from 'lucide-react';
import { diaEMes } from '../compartilhado/dia.ts';
import { cronometro } from './telas.ts';

const CAIXA_DA_VOZ = 'flex min-h-14 items-center border-l-3 border-status-info bg-status-info-soft px-3 text-base';

type PropsDoCorpo = { readonly rascunho: RascunhoDaVoz; readonly segundos: number; readonly hoje: string };

export function RascunhoDaVozNaTela({ rascunho, segundos, hoje }: PropsDoCorpo) {
  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Rascunho da voz"
        className="flex flex-col gap-1.5 border-l-3 border-status-info bg-status-info-soft p-3.5"
      >
        <h2 className="font-body text-base leading-5 font-semibold text-status-info">Preenchido pela voz · confira</h2>
        {rascunho.exemplo ? (
          <p className="flex w-fit items-center gap-1.5 rounded-[3px] border border-dashed border-status-estimated bg-status-estimated-soft px-2.5 py-1 text-base font-semibold text-status-estimated">
            <FlaskConical aria-hidden="true" size={16} />
            Dados de exemplo
          </p>
        ) : null}
        <p className="text-base leading-5 italic">{`“${rascunho.transcricao}”`}</p>
        <p className="flex items-center gap-1.5 text-base leading-5 font-semibold text-status-info">
          <Play aria-hidden="true" size={16} fill="currentColor" />
          {`Ouvir o áudio (${cronometro(segundos)})`}
        </p>
      </section>
      {Object.entries(rascunho.campos).map(([nome, valor]) => (
        <div key={nome} className="flex flex-col gap-1.5">
          <p className="text-base leading-5 font-semibold">{nome}</p>
          <p className={CAIXA_DA_VOZ}>{valor}</p>
        </div>
      ))}
      <div className="flex flex-col gap-1.5">
        <p className="text-base leading-5 font-semibold">Dia</p>
        <p className="flex min-h-14 items-center border border-dashed border-input bg-secondary px-3 text-base">
          {`≈ ${diaEMes(hoje)} · dia da gravação`}
        </p>
      </div>
    </div>
  );
}

type PropsDoRodape = {
  readonly exemplo: boolean;
  readonly temTranscricao: boolean;
  readonly aoCorrigir: () => void;
  readonly aoConfirmar: () => void;
};

export function RodapeDoRascunho({ exemplo, temTranscricao, aoCorrigir, aoConfirmar }: PropsDoRodape) {
  const falta = !temTranscricao ? 'Sem transcrição para conferir' : exemplo ? 'Exemplo · não lança nada' : undefined;
  return (
    <div className="flex gap-2 border-t border-border bg-card px-4 pt-3 pb-4 font-body">
      <button
        type="button"
        onClick={aoCorrigir}
        className="h-18 w-30 shrink-0 border-2 border-foreground bg-card text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:bg-secondary"
      >
        Corrigir
      </button>
      <BotaoDeCampo
        className="min-w-0 flex-1"
        onClick={aoConfirmar}
        {...(falta === undefined ? {} : { oQueFalta: falta })}
      >
        <Check aria-hidden="true" size={22} strokeWidth={2.5} />
        Confirmar
      </BotaoDeCampo>
    </div>
  );
}
