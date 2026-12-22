import type { LancamentoDoCampo } from '@central/dominio';
import { cn } from '@central/ui';
import { Gaveta } from '../../comum/componentes/Gaveta.tsx';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { descricaoDoLancamento } from './descricaoDoLancamento.ts';

const BOTAO = cn(
  'min-h-14 flex-1 px-4 text-base font-semibold',
  'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground',
);

type Confirmacao = {
  readonly lancamento: LancamentoDoCampo;
  readonly rotulo: string;
  readonly aoCancelar: () => void;
  readonly aoConfirmar: () => void;
};

export function ConfirmarSegundaDistribuicao({ lancamento, rotulo, aoCancelar, aoConfirmar }: Confirmacao) {
  const { campo } = useFazendaNoCampo();
  const { titulo, detalhe } = descricaoDoLancamento(campo.foto, lancamento);
  const rodape = (
    <>
      <button type="button" onClick={aoCancelar} className={cn(BOTAO, 'border-2 border-foreground bg-card')}>
        Cancelar
      </button>
      <button
        type="button"
        onClick={aoConfirmar}
        className={cn(BOTAO, 'bg-primary text-primary-foreground active:bg-success')}
      >
        {rotulo}
      </button>
    </>
  );
  return (
    <div className="[&_header_button]:size-12">
      <Gaveta forma="modal" titulo="Este cocho já tem distribuição neste dia" aoFechar={aoCancelar} rodape={rodape}>
        <p className="text-base leading-5.5 font-semibold">{`${titulo} · ${detalhe}`}</p>
        <p className="text-base leading-5.5">
          Já há outro lançamento para o mesmo cocho e o mesmo dia. Se enviar este também, os sacos dos dois somam.
        </p>
      </Gaveta>
    </div>
  );
}
