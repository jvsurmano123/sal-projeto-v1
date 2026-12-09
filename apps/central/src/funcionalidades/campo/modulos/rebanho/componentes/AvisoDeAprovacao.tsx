import type { DecisaoDeAutorizacao } from '@central/dominio';
import { numero } from '../../../componentes/formatos.ts';
import { AvisoDoRebanho } from './AvisoDoRebanho.tsx';

export type PropsAvisoDeAprovacao = {
  readonly decisao: DecisaoDeAutorizacao | null;
  readonly cabecas?: number;
  readonly sentido?: 'saida' | 'entrada';
};

function fim(cabecas: number | undefined, sentido: 'saida' | 'entrada'): string {
  const quantos = cabecas === undefined || cabecas <= 0 ? '' : `${numero(cabecas)} `;
  return sentido === 'saida'
    ? `Os ${quantos}animais só saem do lote depois.`
    : `Os ${quantos}animais só entram no lote depois.`;
}

export function AvisoDeAprovacao({ decisao, cabecas, sentido = 'saida' }: PropsAvisoDeAprovacao) {
  if (decisao !== 'pode_com_aprovacao') return null;
  return (
    <AvisoDoRebanho tom="informativo">
      Abate, compra e venda <strong>vão para a aprovação do admin ou do dono</strong>. {fim(cabecas, sentido)}
    </AvisoDoRebanho>
  );
}
