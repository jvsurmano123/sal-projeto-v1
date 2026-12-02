import { cn } from '@central/ui';
import type { ClipboardEvent, KeyboardEvent } from 'react';
import { chaveDoAlvo, TEXTO_SEM_SUPLEMENTACAO, type AlvoDaGrade } from '../entrada.ts';
import type { AparenciaDaCelula, CelulaExibida } from '../exibicao.ts';

export type EventosDaCelula = {
  readonly aoConfirmar: (alvo: AlvoDaGrade, texto: string) => void;
  readonly aoFocar: (alvo: AlvoDaGrade) => void;
  readonly aoColar: (alvo: AlvoDaGrade, texto: string) => void;
  readonly aoAvancar: (alvo: AlvoDaGrade, passo: 1 | -1) => void;
};

type PropsDaCelula = {
  readonly alvo: AlvoDaGrade;
  readonly rotulo: string;
  readonly exibida: CelulaExibida;
  readonly eventos: EventosDaCelula;
};

const FUNDO: Record<AparenciaDaCelula, string> = {
  normal: '',
  alterada: 'bg-status-warning-soft',
  invalida: 'border-2 border-destructive bg-status-danger-soft',
  sem_plano: 'border border-dashed border-destructive bg-status-danger-soft',
  sem_cabecas: '',
};

function aoTeclar(evento: KeyboardEvent<HTMLInputElement>, alvo: AlvoDaGrade, eventos: EventosDaCelula) {
  if (evento.key !== 'Enter') return;
  evento.preventDefault();
  eventos.aoAvancar(alvo, evento.shiftKey ? -1 : 1);
}

function aoColarNaCelula(evento: ClipboardEvent<HTMLInputElement>, alvo: AlvoDaGrade, eventos: EventosDaCelula) {
  const texto = evento.clipboardData.getData('text/plain');
  if (!/[\t\n]/.test(texto.replace(/\n$/, ''))) return;
  evento.preventDefault();
  eventos.aoColar(alvo, texto);
}

function Legenda({ exibida, linha }: { readonly exibida: CelulaExibida; readonly linha: AlvoDaGrade['linha'] }) {
  if (linha === 'cabecas' && exibida.detalhe === undefined) return null;
  const perigo = exibida.aparencia === 'sem_plano';
  return (
    <span className="flex flex-col items-end">
      {exibida.legenda === '' ? null : (
        <span
          className={cn(
            'text-[11px] leading-[14px] whitespace-nowrap',
            perigo ? 'font-semibold text-destructive' : 'text-muted-foreground',
          )}
        >
          {perigo ? `✕ ${exibida.legenda}` : exibida.legenda}
        </span>
      )}
      {exibida.detalhe === undefined ? null : (
        <span
          className={cn(
            'text-[10px] leading-3 whitespace-nowrap',
            perigo ? 'text-foreground' : 'font-semibold text-destructive',
          )}
        >
          {exibida.detalhe}
        </span>
      )}
    </span>
  );
}

function classesDoValor(exibida: CelulaExibida, linha: AlvoDaGrade['linha']): string {
  const base =
    'w-full min-w-0 bg-transparent text-right font-body tabular-nums outline-none focus-visible:outline-none';
  if (linha === 'cabecas') return cn(base, 'text-xs leading-4 text-muted-foreground');
  if (exibida.aparencia === 'sem_cabecas') return cn(base, 'text-sm leading-[18px] text-muted-foreground');
  if (exibida.texto === TEXTO_SEM_SUPLEMENTACAO) return cn(base, 'text-xs leading-4 font-medium text-foreground');
  return cn(base, 'text-sm leading-[18px] font-semibold text-foreground');
}

function Marcador({ plano }: { readonly plano: 'sim' | 'nao' }) {
  return (
    <span
      aria-hidden="true"
      className={plano === 'sim' ? 'text-sm font-semibold text-foreground' : 'text-xs text-muted-foreground'}
    >
      •
    </span>
  );
}

export function CelulaDaGrade({ alvo, rotulo, exibida, eventos }: PropsDaCelula) {
  const plano = alvo.linha === 'plano';
  const destacada = exibida.aparencia === 'alterada';
  return (
    <div
      role="cell"
      className={cn(
        'flex w-[76px] shrink-0 flex-col items-end justify-center pr-1 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-primary',
        plano ? 'h-11' : 'h-7',
        FUNDO[exibida.aparencia],
      )}
    >
      <span className="flex items-center justify-end gap-1 self-stretch">
        {destacada ? <Marcador plano={plano ? 'sim' : 'nao'} /> : null}
        <input
          key={`${chaveDoAlvo(alvo)}:${exibida.texto}`}
          type="text"
          inputMode="numeric"
          aria-label={rotulo}
          aria-invalid={exibida.aparencia === 'invalida' || undefined}
          data-alvo={chaveDoAlvo(alvo)}
          defaultValue={exibida.texto}
          onFocus={() => {
            eventos.aoFocar(alvo);
          }}
          onBlur={(evento) => {
            if (evento.currentTarget.value !== exibida.texto) eventos.aoConfirmar(alvo, evento.currentTarget.value);
          }}
          onKeyDown={(evento) => {
            aoTeclar(evento, alvo, eventos);
          }}
          onPaste={(evento) => {
            aoColarNaCelula(evento, alvo, eventos);
          }}
          className={classesDoValor(exibida, alvo.linha)}
        />
      </span>
      <Legenda exibida={exibida} linha={alvo.linha} />
    </div>
  );
}
