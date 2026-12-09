import type { SituacaoNaFila } from '@central/dominio';
import { cn } from '@central/ui';
import { CircleCheck, CircleX, Clock, GitMerge, Hourglass, Smartphone } from 'lucide-react';

const SELO: Readonly<
  Record<SituacaoNaFila, { readonly texto: string; readonly cor: string; readonly icone: typeof Clock }>
> = {
  aguardando_envio: { texto: 'Na fila', cor: 'bg-status-offline-soft text-status-offline', icone: Smartphone },
  aceito: { texto: 'Enviado', cor: 'bg-status-ok-soft text-status-ok', icone: CircleCheck },
  em_revisao: { texto: 'Em revisão', cor: 'bg-status-conflict-soft text-status-conflict', icone: GitMerge },
  aguardando_revisao: {
    texto: 'Aguardando revisão',
    cor: 'bg-status-conflict-soft text-status-conflict',
    icone: GitMerge,
  },
  aguardando_aprovacao: {
    texto: 'Aguardando aprovação',
    cor: 'bg-status-info-soft text-status-info',
    icone: Hourglass,
  },
  rejeitado: { texto: 'Rejeitado', cor: 'bg-status-danger-soft text-status-danger', icone: CircleX },
  anulado: { texto: 'Anulado', cor: 'bg-status-offline-soft text-status-offline', icone: CircleX },
  recusado: { texto: 'Falhou', cor: 'bg-status-danger-soft text-status-danger', icone: CircleX },
};

export function SeloDaFila({ situacao }: { readonly situacao: SituacaoNaFila }) {
  const { texto, cor, icone: Icone } = SELO[situacao];
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-[3px] px-2 py-1 text-base leading-4.5 font-semibold', cor)}
    >
      <Icone aria-hidden="true" size={16} strokeWidth={2} />
      {texto}
    </span>
  );
}
