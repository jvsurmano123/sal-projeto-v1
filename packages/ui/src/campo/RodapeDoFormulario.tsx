import { Check, Mic } from 'lucide-react';

import { BotaoDeCampo } from '../componentes/BotaoDeCampo';

export const noPaper = '03 · Campo/T-511 · Distribuição · lançar · celular/Rodapé · voz + salvar' as const;

export type PropsRodapeDoFormulario = {
  readonly rotulo: string;
  readonly aoSalvar: () => void;
  readonly aoFalar: () => void;
  readonly oQueFalta?: string;
  readonly carregando?: boolean;
  readonly confirmacao?: string;
};

export function RodapeDoFormulario({
  rotulo,
  aoSalvar,
  aoFalar,
  oQueFalta,
  carregando,
  confirmacao,
}: PropsRodapeDoFormulario) {
  return (
    <div
      data-rodape-formulario
      className="flex items-center gap-3 border-t-2 border-foreground bg-card px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] font-body"
    >
      <button
        type="button"
        aria-label="Lançar falando"
        onClick={aoFalar}
        className="flex size-15 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:scale-[0.98]"
      >
        <Mic aria-hidden="true" size={26} strokeWidth={2} />
      </button>
      <BotaoDeCampo
        onClick={aoSalvar}
        className="min-w-0 flex-1"
        {...(oQueFalta === undefined ? {} : { oQueFalta })}
        {...(carregando === undefined ? {} : { carregando })}
        {...(confirmacao === undefined ? {} : { confirmacao })}
      >
        <Check aria-hidden="true" size={24} strokeWidth={2.5} />
        {rotulo}
      </BotaoDeCampo>
    </div>
  );
}
