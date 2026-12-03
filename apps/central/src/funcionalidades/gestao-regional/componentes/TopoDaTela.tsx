import type { ReactNode } from 'react';
import { CabecalhoDaPagina } from '../../casca';
import { SeloDeExemplo } from '../../comum';
import type { OrigemDosDados } from '../tipos.ts';

export function TopoDaTela(props: {
  readonly sobretitulo: string;
  readonly titulo: string;
  readonly acao?: ReactNode;
  readonly origem?: OrigemDosDados;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex flex-col gap-2">
        <CabecalhoDaPagina sobretitulo={props.sobretitulo} titulo={props.titulo} />
        {props.origem === 'banco' ? null : <SeloDeExemplo />}
      </div>
      {props.acao === undefined ? null : <div className="flex flex-wrap items-center gap-2">{props.acao}</div>}
    </div>
  );
}
