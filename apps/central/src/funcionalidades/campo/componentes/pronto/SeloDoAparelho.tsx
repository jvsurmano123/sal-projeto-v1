import { cn } from '@central/ui';
import { CircleCheck, CircleHelp, CloudOff, LoaderCircle, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ChecagemDoAparelho } from '../../dados/useAparelhoDoCampo.ts';

export type TomDoSelo = 'ok' | 'atencao' | 'neutro' | 'lendo' | 'registrando' | 'espera_internet';

const VISUAL: Readonly<Record<TomDoSelo, { readonly Icone: LucideIcon; readonly cor: string }>> = {
  ok: { Icone: CircleCheck, cor: 'bg-status-ok-soft text-status-ok' },
  atencao: { Icone: TriangleAlert, cor: 'bg-status-warning-soft text-status-warning' },
  neutro: { Icone: CircleHelp, cor: 'bg-status-offline-soft text-status-offline' },
  lendo: { Icone: LoaderCircle, cor: 'bg-status-offline-soft text-status-offline' },
  registrando: { Icone: LoaderCircle, cor: 'bg-status-syncing-soft text-status-syncing' },
  espera_internet: { Icone: CloudOff, cor: 'bg-status-offline-soft text-status-offline' },
};

export function Selo({ tom, children }: { readonly tom: TomDoSelo; readonly children: string }) {
  const { Icone, cor } = VISUAL[tom];
  return (
    <span
      className={cn(
        'flex shrink-0 items-center gap-1.5 rounded-[3px] px-2 py-0.75 text-base leading-5 font-semibold',
        cor,
      )}
    >
      <Icone
        aria-hidden="true"
        size={20}
        className={cn('shrink-0', Icone === LoaderCircle && 'motion-safe:animate-spin')}
      />
      {children}
    </span>
  );
}

export function SeloLendo() {
  return <Selo tom="lendo">Conferindo…</Selo>;
}

export function SeloDaChecagem({ checagem }: { readonly checagem: ChecagemDoAparelho }) {
  if (checagem === 'sim') return <Selo tom="ok">Ok</Selo>;
  if (checagem === 'nao') return <Selo tom="atencao">Falta</Selo>;
  return <Selo tom="neutro">Não dá para saber</Selo>;
}
