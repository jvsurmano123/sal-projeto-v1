import { RodapeDoFormulario } from '@central/ui';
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
    <RodapeDoFormulario
      rotulo={rotulo}
      aoSalvar={aoSalvar}
      aoFalar={() => {
        void navegar(`/campo/${fazendaId}/voz?tela=${tela}`);
      }}
      {...(oQueFalta === undefined ? {} : { oQueFalta })}
      {...(estado.tipo === 'salvando' ? { carregando: true } : {})}
      {...(estado.tipo === 'salvo' ? { confirmacao } : {})}
    />
  );
}
