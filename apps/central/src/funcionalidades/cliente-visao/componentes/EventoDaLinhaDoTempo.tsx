import type { EventoDaLinhaDoTempoDaTelaDeVisao, TipoDeEventoDaLinhaDoTempoDaTelaDeVisao } from '@central/aplicacao';
import { cn } from '@central/ui';
import { Check, CircleX, FileText, MapPin, Sprout, UsersRound, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { enderecoDaFazenda } from '../../carteira/index.ts';

const ICONES: Record<TipoDeEventoDaLinhaDoTempoDaTelaDeVisao, LucideIcon> = {
  alerta: CircleX,
  rebanho: UsersRound,
  entrega: FileText,
  pastagem: Sprout,
  acao: Check,
  visita: MapPin,
};

const NOMES: Record<TipoDeEventoDaLinhaDoTempoDaTelaDeVisao, string> = {
  alerta: 'Alerta',
  rebanho: 'Evento do rebanho',
  entrega: 'Entrega',
  pastagem: 'Pastagem',
  acao: 'Ação',
  visita: 'Visita',
};

const COR: Record<EventoDaLinhaDoTempoDaTelaDeVisao['gravidade'], string> = {
  danger: 'bg-status-danger-soft text-status-danger',
  informativo: 'bg-status-info-soft text-status-info',
  ok: 'bg-status-ok-soft text-status-ok',
  neutro: 'bg-secondary text-foreground',
};

export function EventoDaLinhaDoTempo(props: {
  readonly evento: EventoDaLinhaDoTempoDaTelaDeVisao;
  readonly fazendaId: string;
}) {
  const { evento } = props;
  const Icone = ICONES[evento.tipo];
  return (
    <li className="flex items-center gap-4 border-t border-border bg-card px-4 py-3 first:border-t-0">
      <span className="w-12 shrink-0 text-[13px] text-muted-foreground tabular-nums">{evento.hora}</span>
      <span
        aria-hidden="true"
        className={cn('flex size-8 shrink-0 items-center justify-center', COR[evento.gravidade])}
      >
        <Icone className="size-4" />
      </span>
      <span className="flex min-w-0 grow flex-col">
        <span className="text-sm leading-5 font-medium text-foreground">{evento.titulo}</span>
        <span className="text-xs leading-4 text-muted-foreground">
          {NOMES[evento.tipo]} · {evento.detalhe}
        </span>
      </span>
      <Link
        to={enderecoDaFazenda(props.fazendaId, evento.destino)}
        aria-label={`Abrir: ${evento.titulo}`}
        className="inline-flex min-h-11 shrink-0 items-center text-[13px] font-medium text-primary hover:underline"
      >
        Abrir ›
      </Link>
    </li>
  );
}
