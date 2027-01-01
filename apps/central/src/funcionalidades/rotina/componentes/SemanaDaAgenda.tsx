import type { VisitaIlegivel, VisitasDoPeriodo } from '@central/aplicacao';
import type { Visita } from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { Link } from 'react-router';
import { nomeDoDia, textoDoDia } from '../../comum';
import { SELO_DA_VISITA } from '../textos.ts';
import { caminhoDaVisita } from './LinhaDaVisita.tsx';
import { VisitasComFalha } from './VisitasComFalha.tsx';

type NomeDaFazenda = (id: string) => string;

function CartaoDaVisita(props: { readonly visita: Visita; readonly fazenda: string }) {
  const { visita } = props;
  return (
    <Link
      to={caminhoDaVisita(visita.id)}
      className="flex flex-col gap-1 border border-l-3 border-border border-l-primary bg-status-ok-soft p-2 hover:bg-secondary"
    >
      <span className="text-xs font-semibold text-foreground tabular-nums">{visita.hora.slice(0, 5)} · Visita</span>
      <span className="text-sm font-medium text-foreground">{props.fazenda}</span>
      <span className="text-xs text-muted-foreground">{visita.objetivo}</span>
      <SeloDeStatus {...SELO_DA_VISITA[visita.situacao]} />
    </Link>
  );
}

function ColunaDoDia(props: {
  readonly titulo: string;
  readonly marca: 'hoje' | 'comum';
  readonly visitas: ReadonlyArray<Visita>;
  readonly ilegiveis: ReadonlyArray<VisitaIlegivel>;
  readonly nomeDaFazenda: NomeDaFazenda;
}) {
  return (
    <section
      aria-label={props.titulo}
      className="flex min-h-64 min-w-0 flex-col border-r border-border bg-card last:border-r-0"
    >
      <h2
        className={`font-body border-b-2 bg-secondary px-3 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase ${props.marca === 'hoje' ? 'border-b-primary text-foreground' : 'border-b-border'}`}
      >
        {props.titulo}
        {props.marca === 'hoje' ? ' · hoje' : ''}
      </h2>
      <div className="flex flex-col gap-2 p-2">
        {props.visitas.length + props.ilegiveis.length === 0 ? (
          <p className="px-1 text-xs text-muted-foreground">livre</p>
        ) : null}
        <VisitasComFalha visitas={props.ilegiveis} nomeDaFazenda={props.nomeDaFazenda} />
        {props.visitas.map((visita) => (
          <CartaoDaVisita key={visita.id} visita={visita} fazenda={props.nomeDaFazenda(visita.fazendaId)} />
        ))}
      </div>
    </section>
  );
}

function tituloDoDia(dia: string): string {
  return `${nomeDoDia(dia)} ${textoDoDia(dia).slice(0, 2)}`;
}

export function SemanaDaAgenda(props: {
  readonly dias: ReadonlyArray<string>;
  readonly periodo: VisitasDoPeriodo;
  readonly hoje: string;
  readonly nomeDaFazenda: NomeDaFazenda;
}) {
  const duteis = props.dias.slice(0, 5);
  const fimDeSemana = props.dias.slice(5);
  const doDia = (lista: ReadonlyArray<string>) => ({
    visitas: props.periodo.visitas.filter(({ dia }) => lista.includes(dia)),
    ilegiveis: props.periodo.ilegiveis.filter(({ dia }) => lista.includes(dia)),
  });
  return (
    <div className="grid grid-cols-1 border border-border md:grid-cols-[repeat(5,minmax(0,1fr))_minmax(0,0.7fr)]">
      {duteis.map((dia) => (
        <ColunaDoDia
          key={dia}
          titulo={tituloDoDia(dia)}
          marca={dia === props.hoje ? 'hoje' : 'comum'}
          {...doDia([dia])}
          nomeDaFazenda={props.nomeDaFazenda}
        />
      ))}
      <ColunaDoDia
        titulo={fimDeSemana.map((dia) => nomeDoDia(dia)).join(' · ')}
        marca={fimDeSemana.includes(props.hoje) ? 'hoje' : 'comum'}
        {...doDia(fimDeSemana)}
        nomeDaFazenda={props.nomeDaFazenda}
      />
    </div>
  );
}
