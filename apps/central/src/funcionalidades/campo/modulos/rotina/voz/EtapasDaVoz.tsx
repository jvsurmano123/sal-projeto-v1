import { Mic, Square, WifiOff } from 'lucide-react';
import { cronometro } from './telas.ts';

const BOTAO_REDONDO =
  'flex size-20 items-center justify-center rounded-full focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:scale-[0.98]';

export function EtapaDeInicio({ aoComecar }: { readonly aoComecar: () => void }) {
  return (
    <section className="flex flex-col items-center gap-4 py-6">
      <button
        type="button"
        aria-label="Começar a gravar"
        onClick={aoComecar}
        className={`${BOTAO_REDONDO} bg-accent text-accent-foreground`}
      >
        <Mic aria-hidden="true" size={36} />
      </button>
      <p className="text-center text-lg font-semibold">Toque e fale o lançamento</p>
      <p className="text-center text-base">Funciona sem sinal. O áudio não é gravado nesta versão.</p>
    </section>
  );
}

type PropsDaGravacao = { readonly segundos: number; readonly online: boolean; readonly aoParar: () => void };

export function EtapaGravando({ segundos, online, aoParar }: PropsDaGravacao) {
  return (
    <section className="flex flex-col items-center gap-4 py-6">
      <button
        type="button"
        aria-label="Parar de gravar"
        onClick={aoParar}
        className={`${BOTAO_REDONDO} bg-destructive text-destructive-foreground`}
      >
        <Square aria-hidden="true" size={32} fill="currentColor" />
      </button>
      <p role="timer" className="text-xl font-semibold tabular-nums">{`Gravando · ${cronometro(segundos)}`}</p>
      {online ? null : (
        <p className="flex items-start gap-2 border-l-3 border-status-offline bg-status-offline-soft p-3 text-base">
          <WifiOff aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
          Sem sinal: o áudio fica guardado e vira rascunho quando conectar.
        </p>
      )}
    </section>
  );
}

type PropsDoGuardado = { readonly segundos: number; readonly online: boolean; readonly aoPreencherAMao: () => void };

export function EtapaGuardada({ segundos, online, aoPreencherAMao }: PropsDoGuardado) {
  if (online)
    return (
      <p role="status" className="text-lg font-semibold">
        Transformando a fala em rascunho…
      </p>
    );
  return (
    <section className="flex flex-col gap-3">
      <p
        role="status"
        className="flex items-start gap-2 border-l-3 border-status-offline bg-status-offline-soft p-3 text-base font-semibold"
      >
        <WifiOff aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
        {`Áudio guardado (${cronometro(segundos)}). Sem sinal: vira rascunho quando conectar.`}
      </p>
      <button
        type="button"
        onClick={aoPreencherAMao}
        className="min-h-12 border-2 border-foreground bg-card text-base font-semibold active:bg-secondary"
      >
        Preencher à mão agora
      </button>
    </section>
  );
}
