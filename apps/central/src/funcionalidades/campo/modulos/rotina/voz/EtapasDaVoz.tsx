import { Mic, Square, WifiOff } from 'lucide-react';
import { cronometro } from './telas.ts';

const BOTAO_REDONDO =
  'flex items-center justify-center rounded-full focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:scale-[0.98]';

const ALTURAS_DA_ONDA = ['h-3', 'h-6', 'h-9', 'h-4.5', 'h-7.5', 'h-10', 'h-5.5', 'h-3.5', 'h-7', 'h-2.5'];

const EXEMPLO = '“Coloquei sete sacos no cocho do Aroeira três. Cocho bom.”';

export function AvisoSemSinal({ children }: { readonly children: string }) {
  return (
    <p
      role="status"
      className="flex gap-2.5 self-stretch bg-status-offline-soft p-3 text-base leading-5 text-foreground"
    >
      <WifiOff aria-hidden="true" size={20} className="shrink-0 text-status-offline" />
      {children}
    </p>
  );
}

export function EtapaDeInicio({ aoComecar }: { readonly aoComecar: () => void }) {
  return (
    <section className="flex flex-col items-center gap-4.5 px-0 py-8">
      <p className="text-center text-base leading-5.5">{`Exemplo: ${EXEMPLO}`}</p>
      <button
        type="button"
        aria-label="Começar a gravar"
        onClick={aoComecar}
        className={`${BOTAO_REDONDO} size-24 bg-accent text-accent-foreground`}
      >
        <Mic aria-hidden="true" size={40} />
      </button>
      <p className="text-center text-lg font-semibold">Toque e fale o lançamento</p>
      <p className="text-center text-base">Funciona sem sinal. O áudio fica guardado no aparelho até transcrever.</p>
    </section>
  );
}

type PropsDaGravacao = { readonly segundos: number; readonly online: boolean; readonly aoParar: () => void };

export function EtapaGravando({ segundos, online, aoParar }: PropsDaGravacao) {
  return (
    <section className="flex flex-col items-center gap-4.5 px-0 py-8">
      <p className="text-center text-base leading-5.5">{`Exemplo: ${EXEMPLO}`}</p>
      <div className="flex size-34 items-center justify-center rounded-full bg-status-danger-soft">
        <button
          type="button"
          aria-label="Parar de gravar"
          onClick={aoParar}
          className={`${BOTAO_REDONDO} size-24 bg-destructive text-destructive-foreground`}
        >
          <Square aria-hidden="true" size={30} fill="currentColor" strokeWidth={0} />
        </button>
      </div>
      <p
        role="timer"
        className="text-xl font-bold text-destructive tabular-nums"
      >{`Gravando · ${cronometro(segundos)}`}</p>
      <div aria-hidden="true" className="flex h-10 items-center gap-1">
        {ALTURAS_DA_ONDA.map((altura) => (
          <span key={altura} className={`w-1 bg-foreground ${altura}`} />
        ))}
      </div>
      {online ? null : (
        <AvisoSemSinal>
          Sem sinal: o áudio fica guardado e vira rascunho quando conectar. Nada entra sem você conferir.
        </AvisoSemSinal>
      )}
    </section>
  );
}

export function RodapeDaGravacao({ aoParar }: { readonly aoParar: () => void }) {
  return (
    <div className="flex flex-col gap-2 border-t border-border bg-card px-4 pt-3 pb-4 font-body">
      <button
        type="button"
        onClick={aoParar}
        className="flex h-18 items-center justify-center gap-2.5 bg-foreground text-xl font-semibold text-background focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:scale-[0.98]"
      >
        <Square aria-hidden="true" size={18} fill="currentColor" strokeWidth={0} />
        Parar e guardar
      </button>
    </div>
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
      <AvisoSemSinal>{`Áudio guardado (${cronometro(segundos)}). Sem sinal: vira rascunho quando conectar.`}</AvisoSemSinal>
      <button
        type="button"
        onClick={aoPreencherAMao}
        className="h-14 border-2 border-foreground bg-card text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:bg-secondary"
      >
        Preencher à mão agora
      </button>
    </section>
  );
}
