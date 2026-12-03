import { NumeroComUnidade } from '@central/ui';
import { useState } from 'react';
import { formatarNumero, lerNumero } from './formatos.ts';

export type SituacaoDoCampo = 'igual' | 'alterado';

export type PropsDoCampoDecimal = {
  readonly rotulo: string;
  readonly unidade: string;
  readonly valor: number;
  readonly casas: number;
  readonly situacao: SituacaoDoCampo;
  readonly erro?: string | undefined;
  readonly dica?: string | undefined;
  readonly desabilitado?: 'sim' | 'nao';
  readonly aoMudar: (valor: number) => void;
};

function textoDoValor(valor: number, casas: number) {
  return Number.isFinite(valor) ? formatarNumero(valor, casas) : '';
}

export function CampoDecimal(props: PropsDoCampoDecimal) {
  const [editando, setEditando] = useState<string | null>(null);
  const alterado = props.situacao === 'alterado';
  return (
    <div className="flex grow basis-0 flex-col gap-1.5">
      <NumeroComUnidade
        rotulo={props.rotulo}
        unidade={props.unidade}
        erro={props.erro}
        disabled={props.desabilitado === 'sim'}
        data-alterado={alterado ? 'sim' : undefined}
        className={alterado ? '[&>div]:bg-status-warning-soft' : undefined}
        value={editando ?? `${alterado ? '• ' : ''}${textoDoValor(props.valor, props.casas)}`}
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
      />
      {props.dica === undefined ? null : <p className="text-xs leading-4 text-muted-foreground">{props.dica}</p>}
    </div>
  );
}
