import {
  CircleCheck,
  CircleX,
  EqualApproximately,
  GitMerge,
  Info,
  RefreshCw,
  TriangleAlert,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';

export const noPaper = '01 · Design system/03 · Semântica de status' as const;

export const ESTADOS_DO_SELO = [
  'ok',
  'warning',
  'danger',
  'info',
  'estimated',
  'offline',
  'conflict',
  'syncing',
] as const;

export type EstadoDoSelo = (typeof ESTADOS_DO_SELO)[number];

type AparenciaDoEstado = {
  palavra: string;
  Icone: LucideIcon;
  classesDoSelo: string;
  classesDoIcone?: string;
  classesDaPalavra?: string;
};

const SELO_COMUM = 'px-2.5 py-1';
const SELO_TRACEJADO = 'border border-dashed px-2.25 py-0.75';

function aparenciaDo(estado: EstadoDoSelo): AparenciaDoEstado {
  switch (estado) {
    case 'ok':
      return {
        palavra: 'Na meta',
        Icone: CircleCheck,
        classesDoSelo: `${SELO_COMUM} bg-status-ok-soft text-status-ok`,
      };
    case 'warning':
      return {
        palavra: 'Atenção',
        Icone: TriangleAlert,
        classesDoSelo: `${SELO_COMUM} bg-status-warning-soft text-status-warning`,
      };
    case 'danger':
      return {
        palavra: 'Crítico',
        Icone: CircleX,
        classesDoSelo: `${SELO_COMUM} bg-status-danger-soft text-status-danger`,
      };
    case 'info':
      return {
        palavra: 'Informativo',
        Icone: Info,
        classesDoSelo: `${SELO_COMUM} bg-status-info-soft text-status-info`,
      };
    case 'estimated':
      return {
        palavra: 'Estimado',
        Icone: EqualApproximately,
        classesDoSelo: `${SELO_TRACEJADO} border-status-estimated bg-status-estimated-soft text-status-estimated`,
      };
    case 'offline':
      return {
        palavra: 'Offline',
        Icone: WifiOff,
        classesDoSelo: `${SELO_COMUM} bg-status-offline-soft text-status-offline`,
      };
    case 'conflict':
      return {
        palavra: 'Conflito',
        Icone: GitMerge,
        classesDoSelo: `${SELO_COMUM} bg-status-conflict-soft text-status-conflict`,
      };
    case 'syncing':
      return {
        palavra: 'Sincronizando',
        Icone: RefreshCw,
        classesDoSelo: `${SELO_COMUM} bg-status-syncing-soft text-status-syncing`,
        classesDoIcone: 'animate-spin motion-reduce:animate-none',
        classesDaPalavra: "motion-reduce:after:content-['…']",
      };
  }
}

type PropsDoSeloDeStatus = {
  estado: EstadoDoSelo;
  palavra?: string;
  icone?: LucideIcon;
};

export function SeloDeStatus({ estado, palavra, icone }: PropsDoSeloDeStatus) {
  const aparencia = aparenciaDo(estado);
  const Icone = icone ?? aparencia.Icone;
  return (
    <span
      data-estado={estado}
      className={`inline-flex items-center gap-1.5 rounded-[3px] font-body text-[13px] leading-4 font-semibold ${aparencia.classesDoSelo}`}
    >
      <Icone aria-hidden="true" className={`size-4 shrink-0 ${aparencia.classesDoIcone ?? ''}`} />
      <span className={aparencia.classesDaPalavra}>{palavra ?? aparencia.palavra}</span>
    </span>
  );
}
