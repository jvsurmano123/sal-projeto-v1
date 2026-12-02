import type { ReactNode } from 'react';

export type TomDoAviso = 'perigo' | 'offline';

const ESTILO_DO_TOM: Record<TomDoAviso, { readonly caixa: string; readonly titulo: string }> = {
  perigo: { caixa: 'border-destructive bg-status-danger-soft', titulo: 'text-destructive' },
  offline: { caixa: 'border-status-offline bg-status-offline-soft', titulo: 'text-status-offline' },
};

export function AvisoDeAcesso(props: {
  readonly tom: TomDoAviso;
  readonly titulo: string;
  readonly children: ReactNode;
}) {
  const estilo = ESTILO_DO_TOM[props.tom];
  return (
    <div role="alert" className={`flex flex-col gap-0.5 border-l-3 p-3 ${estilo.caixa}`}>
      <p className={`text-sm leading-5 font-semibold ${estilo.titulo}`}>{props.titulo}</p>
      <p className="text-[13px] leading-[18px] text-foreground">{props.children}</p>
    </div>
  );
}
