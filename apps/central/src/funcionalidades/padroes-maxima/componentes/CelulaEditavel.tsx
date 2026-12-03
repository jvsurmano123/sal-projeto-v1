import { useState } from 'react';

export function lerNumero(texto: string): number | null {
  const valor = Number(texto.trim().replace(',', '.'));
  return texto.trim() === '' || !Number.isFinite(valor) ? null : valor;
}

export function textoDoValor(valor: number, casas: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function CelulaEditavel(props: {
  readonly rotulo: string;
  readonly valor: number;
  readonly original: number;
  readonly casas: number;
  readonly invalida: 'sim' | 'nao';
  readonly aoMudar: (valor: number) => void;
}) {
  const [texto, setTexto] = useState(textoDoValor(props.valor, props.casas));
  const alterada = props.valor !== props.original;
  const classes =
    props.invalida === 'sim'
      ? 'border-2 border-destructive bg-status-danger-soft'
      : alterada
        ? 'border border-border bg-status-warning-soft'
        : 'border border-transparent bg-transparent hover:border-input';
  return (
    <label className="relative flex items-center">
      <span className="sr-only">{props.rotulo}</span>
      {alterada ? (
        <span aria-hidden="true" className="absolute left-2 text-xs">
          •
        </span>
      ) : null}
      <input
        value={texto}
        inputMode="decimal"
        aria-invalid={props.invalida === 'sim' ? true : undefined}
        onChange={(evento) => {
          setTexto(evento.target.value);
          const numero = lerNumero(evento.target.value);
          if (numero !== null) props.aoMudar(numero);
        }}
        className={`h-9 w-24 rounded-none px-2 text-right text-sm tabular-nums ${classes}`}
      />
    </label>
  );
}
