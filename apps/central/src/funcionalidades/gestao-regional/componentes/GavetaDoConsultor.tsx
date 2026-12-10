import { Gaveta } from '../../comum';
import type { ConsultorDaEquipe } from '../tipos.ts';
import { BarraDeCarga, percentualDaCarga } from './BarraDeCarga.tsx';
import { SeloDaCarga } from './SeloDaCarga.tsx';
import { cargaConhecida, ouSemBase } from './SemBase.tsx';
import { DefinicaoDaCapacidade } from './DefinicaoDaCapacidade.tsx';

export function GavetaDoConsultor(props: {
  readonly consultor: ConsultorDaEquipe;
  readonly aoFechar: () => void;
  readonly aoGravar?: (() => void) | undefined;
}) {
  const { consultor } = props;
  const carga = cargaConhecida(consultor.horas, consultor.capacidade);
  return (
    <Gaveta titulo={consultor.nome} aoFechar={props.aoFechar}>
      <SeloDaCarga situacao={consultor.situacao} />
      <p className="text-sm text-muted-foreground">{consultor.detalhe}</p>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <dt className="text-muted-foreground">Visitas da semana</dt>
        <dd className="font-semibold tabular-nums">{consultor.visitasDaSemana}</dd>
        <dt className="text-muted-foreground">Entregas a vencer</dt>
        <dd className="font-semibold tabular-nums">{ouSemBase(consultor.entregasAVencer)}</dd>
        <dt className="text-muted-foreground">Clientes no vermelho</dt>
        <dd className="font-semibold tabular-nums">{ouSemBase(consultor.clientesNoVermelho)}</dd>
        <dt className="text-muted-foreground">Carga</dt>
        <dd className="font-semibold tabular-nums">
          {carga === null ? ouSemBase(null) : `${String(percentualDaCarga(carga.horas, carga.capacidade))}%`}
        </dd>
      </dl>
      {carga === null ? null : <BarraDeCarga horas={carga.horas} capacidade={carga.capacidade} />}
      {props.aoGravar === undefined ? null : (
        <DefinicaoDaCapacidade consultorId={consultor.id} aoGravar={props.aoGravar} />
      )}
    </Gaveta>
  );
}
