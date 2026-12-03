import { BotaoDeCampo, cn } from '@central/ui';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type PropsEstadoDoCampo = {
  readonly icone: LucideIcon;
  readonly titulo: string;
  readonly children?: ReactNode;
  readonly acao?: { readonly rotulo: string; readonly aoClicar: () => void; readonly carregando?: boolean };
  readonly tom?: 'neutro' | 'aviso' | 'perigo';
};

const TOM: Record<NonNullable<PropsEstadoDoCampo['tom']>, string> = {
  neutro: 'text-foreground',
  aviso: 'text-status-warning',
  perigo: 'text-status-danger',
};

export function EstadoDoCampo({ icone: Icone, titulo, children, acao, tom = 'neutro' }: PropsEstadoDoCampo) {
  return (
    <section className="flex flex-col items-start gap-3 border-2 border-border bg-card p-4 font-body">
      <Icone aria-hidden="true" size={32} strokeWidth={2} className={cn(TOM[tom])} />
      <h2 className="font-display text-titulo-2 font-semibold text-foreground">{titulo}</h2>
      {children === undefined ? null : <div className="text-base leading-6 text-foreground">{children}</div>}
      {acao === undefined ? null : (
        <BotaoDeCampo
          onClick={acao.aoClicar}
          className="w-full"
          {...(acao.carregando === true ? { carregando: true } : {})}
        >
          {acao.rotulo}
        </BotaoDeCampo>
      )}
    </section>
  );
}
