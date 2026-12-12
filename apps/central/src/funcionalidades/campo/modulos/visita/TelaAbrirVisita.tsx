import { visitaEmAndamento, type VisitaDaAgendaDoConsultor } from '@central/dominio';
import { BotaoDeCampo } from '@central/ui';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { diaPorExtenso } from '../rotina/compartilhado/dia.ts';
import { useVisitas } from './dadosDaVisita.ts';

export const prancheta = 'T-104' as const;

const SOBRETITULO = 'text-xs leading-4 font-semibold tracking-widest text-muted-foreground uppercase';

function AgendaDeHoje({ agenda }: { readonly agenda: ReadonlyArray<VisitaDaAgendaDoConsultor> }) {
  const navegar = useNavigate();
  const { fazendaId, nomeDaFazenda } = useFazendaNoCampo();
  if (agenda.length === 0) {
    return <p className="text-base leading-6 text-muted-foreground">Nenhuma visita agendada hoje nesta fazenda.</p>;
  }
  return (
    <ul aria-label="Agenda de hoje" className="flex flex-col gap-3">
      {agenda.map((item, posicao) => (
        <li
          key={item.id}
          className={
            posicao === 0
              ? 'flex flex-col gap-3 border border-border border-l-4 border-l-primary bg-card p-4'
              : 'flex flex-col gap-3 border border-border bg-card p-4'
          }
        >
          <p className={SOBRETITULO}>{item.hora}</p>
          <p className="text-lg leading-6 font-semibold">{`${nomeDaFazenda} · ${item.objetivo}`}</p>
          <BotaoDeCampo
            onClick={() => {
              void navegar(`/campo/${fazendaId}/visita/nova?agenda=${item.id}`);
            }}
          >
            Abrir visita aqui
          </BotaoDeCampo>
        </li>
      ))}
    </ul>
  );
}

export function TelaAbrirVisita() {
  const { campo, fazendaId } = useFazendaNoCampo();
  const visitas = useVisitas();
  const andamento = visitaEmAndamento(visitas);
  const abertas = new Set(visitas.map(({ visitaId }) => visitaId));
  const agenda = (campo.foto.consultor?.agenda ?? []).filter(
    (item) => item.dia === campo.hoje && item.situacao === 'agendada' && !abertas.has(item.id),
  );
  return (
    <TelaDoCampo titulo="Abrir visita" subtitulo={diaPorExtenso(campo.hoje, campo.hoje)}>
      {andamento === null ? null : (
        <Link
          to={`/campo/${fazendaId}/visita/${andamento.visitaId}`}
          className="flex items-center gap-3 border-2 border-foreground bg-card p-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <span className="flex grow flex-col">
            <span className={SOBRETITULO}>Em andamento</span>
            <span className="text-lg leading-6 font-semibold">{`Continuar · ${andamento.objetivo}`}</span>
          </span>
          <ChevronRight aria-hidden="true" size={24} />
        </Link>
      )}
      <section aria-labelledby="agenda-de-hoje" className="flex flex-col gap-3">
        <p id="agenda-de-hoje" className={SOBRETITULO}>
          Agenda de hoje
        </p>
        <h2 className="font-display text-titulo-2 font-semibold">Onde você está?</h2>
        <p className="text-base leading-6">
          A agenda e as fazendas baixadas funcionam sem sinal. O GPS marca a chegada quando você abrir.
        </p>
        <AgendaDeHoje agenda={agenda} />
      </section>
      <section aria-labelledby="visita-avulsa" className="flex flex-col gap-3">
        <p id="visita-avulsa" className={SOBRETITULO}>
          Visita avulsa · sem agendar (D-315)
        </p>
        <p className="text-base leading-6">Passou na fazenda fora da agenda? Abra aqui. Conta na frequência igual.</p>
        <Link
          to="/campo/semana"
          className="text-base font-semibold text-primary underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Outra fazenda? Fazendas da semana
        </Link>
        <Link
          to={`/campo/${fazendaId}/visita/nova`}
          className="flex h-14 items-center justify-center border-2 border-foreground bg-card text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground active:bg-secondary"
        >
          Abrir visita avulsa
        </Link>
      </section>
    </TelaDoCampo>
  );
}
