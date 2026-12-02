import type { ClassificacaoDeLotacao, OrigemDoPeso } from '@central/dominio';
import { CircleCheck, CircleX, Lock, TriangleAlert, type LucideIcon } from 'lucide-react';

export type EstadoDaFaixa = ClassificacaoDeLotacao['faixa'] | 'vedado' | 'a_revisar';

type Aparencia = { readonly Icone: LucideIcon; readonly classes: string };

function aparenciaDa(estado: EstadoDaFaixa): Aparencia {
  switch (estado) {
    case 'verde':
      return { Icone: CircleCheck, classes: 'bg-status-ok-soft text-status-ok' };
    case 'amarelo':
      return { Icone: TriangleAlert, classes: 'bg-status-warning-soft text-status-warning' };
    case 'vermelho':
      return { Icone: CircleX, classes: 'bg-status-danger-soft text-status-danger' };
    case 'vedado':
      return { Icone: Lock, classes: 'bg-status-offline-soft text-status-offline' };
    case 'a_revisar':
      return {
        Icone: TriangleAlert,
        classes: 'border border-dashed border-status-estimated bg-status-estimated-soft text-status-estimated',
      };
  }
}

export function palavraDaFaixa(faixa: ClassificacaoDeLotacao['faixa']): string {
  switch (faixa) {
    case 'verde':
      return 'Dentro';
    case 'amarelo':
      return 'Atenção';
    case 'vermelho':
      return 'Acima';
  }
}

export function SeloDaFaixa({
  estado,
  texto,
  origem = 'pesagem',
}: {
  readonly estado: EstadoDaFaixa;
  readonly texto: string;
  readonly origem?: OrigemDoPeso;
}) {
  const { Icone, classes } = aparenciaDa(estado);
  const tracejado = origem === 'estimado' ? 'border border-dashed border-current px-[7px] py-0.5' : 'px-2 py-[3px]';
  return (
    <span
      data-faixa={estado}
      className={`inline-flex items-center gap-1 rounded-[3px] font-body text-xs leading-4 font-semibold whitespace-pre tabular-nums ${estado === 'a_revisar' ? 'px-[7px] py-0.5' : tracejado} ${classes}`}
    >
      <Icone aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={2.4} />
      {texto}
    </span>
  );
}
