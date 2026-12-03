import { useState } from 'react';
import { formatarNumero, lerNumero } from './formatos.ts';

export type EstadoDaCelula = 'padrao' | 'alterada' | 'invalida';

const ESTILO_DA_CELULA: Readonly<Record<EstadoDaCelula, string>> = {
  padrao: 'bg-transparent',
  alterada: 'bg-status-warning-soft',
  invalida: 'border-2 border-destructive bg-status-danger-soft',
};

export function estadoDaCelula(atual: number, base: number | undefined, invalida: 'sim' | 'nao'): EstadoDaCelula {
  if (invalida === 'sim') return 'invalida';
  return base === undefined || Object.is(atual, base) ? 'padrao' : 'alterada';
}

export type PropsDaCelulaNumerica = {
  readonly rotulo: string;
  readonly valor: number;
  readonly casas: number;
  readonly estado: EstadoDaCelula;
  readonly desabilitado: 'sim' | 'nao';
  readonly aoMudar: (valor: number) => void;
  readonly className?: string;
};

function textoDoValor(valor: number, casas: number) {
  return Number.isFinite(valor) ? formatarNumero(valor, casas) : '';
}

export function CelulaNumerica(props: PropsDaCelulaNumerica) {
  const [editando, setEditando] = useState<string | null>(null);
  const marca = props.estado === 'alterada' ? '• ' : '';
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={props.rotulo}
      aria-invalid={props.estado === 'invalida' || undefined}
      data-estado={props.estado}
      disabled={props.desabilitado === 'sim'}
      value={editando ?? `${marca}${textoDoValor(props.valor, props.casas)}`}
      onFocus={() => {
        setEditando(textoDoValor(props.valor, props.casas));
      }}
      onChange={(evento) => {
        setEditando(evento.target.value);
      }}
      onBlur={() => {
        if (editando !== null) props.aoMudar(lerNumero(editando));
        setEditando(null);
      }}
      className={`h-10 w-[50px] shrink-0 rounded-none px-1 text-right text-sm leading-5 text-foreground tabular-nums outline-none focus-visible:border-2 focus-visible:border-primary disabled:cursor-not-allowed ${ESTILO_DA_CELULA[props.estado]} ${props.className ?? ''}`}
    />
  );
}
