import { Gaveta } from '../../comum';
import type { ConsultorDaEquipe } from '../tipos.ts';
import { BarraDeCarga, percentualDaCarga } from './BarraDeCarga.tsx';
import { SeloDaCarga } from './SeloDaCarga.tsx';

export function GavetaDoConsultor(props: { readonly consultor: ConsultorDaEquipe; readonly aoFechar: () => void }) {
  const { consultor } = props;
  return (
    <Gaveta titulo={consultor.nome} aoFechar={props.aoFechar}>
      <SeloDaCarga situacao={consultor.situacao} />
      <p className="text-sm text-muted-foreground">{consultor.detalhe}</p>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <dt className="text-muted-foreground">Visitas da semana</dt>
        <dd className="font-semibold tabular-nums">{consultor.visitasDaSemana}</dd>
        <dt className="text-muted-foreground">Entregas a vencer</dt>
        <dd className="font-semibold tabular-nums">{consultor.entregasAVencer}</dd>
        <dt className="text-muted-foreground">Clientes no vermelho</dt>
        <dd className="font-semibold tabular-nums">{consultor.clientesNoVermelho}</dd>
        <dt className="text-muted-foreground">Carga</dt>
        <dd className="font-semibold tabular-nums">{percentualDaCarga(consultor.horas, consultor.capacidade)}%</dd>
      </dl>
      <BarraDeCarga horas={consultor.horas} capacidade={consultor.capacidade} />
    </Gaveta>
  );
}
