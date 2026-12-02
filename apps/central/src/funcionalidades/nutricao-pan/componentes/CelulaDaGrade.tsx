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

const LARGURA_DA_CELULA = 76;
const ESPACO_ENTRE_CELULAS = 4;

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

type PropsDoCampo = {
  readonly alvo: AlvoDaGrade;
  readonly rotulo: string;
  readonly texto: string;
  readonly invalida: 'sim' | 'nao';
  readonly eventos: EventosDaCelula;
  readonly className: string;
};

export function CampoDaCelula({ alvo, rotulo, texto, invalida, eventos, className }: PropsDoCampo) {
  return (
    <input
      key={`${chaveDoAlvo(alvo)}:${texto}`}
      type="text"
      inputMode="numeric"
      aria-label={rotulo}
      aria-invalid={invalida === 'sim' || undefined}
      data-alvo={chaveDoAlvo(alvo)}
      defaultValue={texto}
      onFocus={() => {
        eventos.aoFocar(alvo);
      }}
      onBlur={(evento) => {
        if (evento.currentTarget.value !== texto) eventos.aoConfirmar(alvo, evento.currentTarget.value);
      }}
      onKeyDown={(evento) => {
        aoTeclar(evento, alvo, eventos);
      }}
      onPaste={(evento) => {
        aoColarNaCelula(evento, alvo, eventos);
      }}
      className={className}
    />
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
        <CampoDaCelula
          alvo={alvo}
          rotulo={rotulo}
          texto={exibida.texto}
          invalida={exibida.aparencia === 'invalida' ? 'sim' : 'nao'}
          eventos={eventos}
          className={classesDoValor(exibida, alvo.linha)}
        />
      </span>
      <Legenda exibida={exibida} linha={alvo.linha} />
    </div>
  );
}

export function CaixaSemPlano({
  alvos,
  rotulos,
  cabecas,
  eventos,
}: {
  readonly alvos: ReadonlyArray<AlvoDaGrade>;
  readonly rotulos: ReadonlyArray<string>;
  readonly cabecas: string;
  readonly eventos: EventosDaCelula;
}) {
  return (
    <div
      role="cell"
      aria-colspan={alvos.length}
      style={{ width: `${String(alvos.length * LARGURA_DA_CELULA + (alvos.length - 1) * ESPACO_ENTRE_CELULAS)}px` }}
      className="group relative flex h-10 shrink-0 flex-col items-center justify-center border border-dashed border-destructive bg-status-danger-soft focus-within:border-solid focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-primary"
    >
      <span className="absolute inset-0 flex gap-1">
        {alvos.map((alvo, indice) => (
          <CampoDaCelula
            key={chaveDoAlvo(alvo)}
            alvo={alvo}
            rotulo={rotulos[indice] ?? ''}
            texto=""
            invalida="nao"
            eventos={eventos}
            className="h-full w-[76px] shrink-0 bg-transparent pr-1 text-right font-body text-sm leading-[18px] font-semibold text-foreground tabular-nums outline-none focus-visible:outline-none"
          />
        ))}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none flex flex-col items-center font-body group-focus-within:invisible"
      >
        <span className="text-xs leading-4 font-semibold text-destructive">{`✕ sem plano · ${cabecas}`}</span>
        <span className="text-[11px] leading-[14px] text-foreground">escolha um suplemento ou “sem supl.”</span>
      </span>
    </div>
  );
}
