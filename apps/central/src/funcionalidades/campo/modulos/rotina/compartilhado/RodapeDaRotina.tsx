import { BotaoDeCampo } from '@central/ui';
import { Mic } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import type { EstadoDoLancamento } from './useLancar.ts';

type Props = {
  readonly tela: string;
  readonly rotulo: string;
  readonly confirmacao: string;
  readonly estado: EstadoDoLancamento;
  readonly aoSalvar: () => void;
  readonly oQueFalta?: string | undefined;
};

export function RodapeDaRotina({ tela, rotulo, confirmacao, estado, aoSalvar, oQueFalta }: Props) {
  const navegar = useNavigate();
  const { fazendaId } = useFazendaNoCampo();
  return (
    <div className="flex items-center gap-3 border-t border-border bg-card px-4 pt-3 pb-4 font-body">
      <button
        type="button"
        aria-label="Lançar falando"
        onClick={() => {
          void navegar(`/campo/${fazendaId}/voz?tela=${tela}`);
        }}
        className="flex size-15 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:scale-[0.98]"
      >
        <Mic aria-hidden="true" size={26} strokeWidth={2} />
      </button>
      <BotaoDeCampo
        onClick={aoSalvar}
        className="min-w-0 flex-1"
        {...(oQueFalta === undefined ? {} : { oQueFalta })}
        {...(estado.tipo === 'salvando' ? { carregando: true } : {})}
        {...(estado.tipo === 'salvo' ? { confirmacao } : {})}
      >
        {rotulo}
      </BotaoDeCampo>
    </div>
  );
}
