import { BotaoDeCampo } from '@central/ui';
import type { PassoDaTransferencia } from './estadoDaTransferencia.ts';

const BOTAO_VOLTAR =
  'flex h-18 w-22 shrink-0 items-center justify-center border-2 border-input bg-card text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:bg-secondary';

const ROTULOS: Readonly<Record<PassoDaTransferencia, string>> = {
  origem: 'Continuar',
  destino: 'Revisar transferência',
  revisao: 'Salvar transferência',
  resultado: '',
};

export type PropsRodapeDaTransferencia = {
  readonly passo: PassoDaTransferencia;
  readonly oQueFalta: string | undefined;
  readonly carregando: boolean;
  readonly pedido: boolean;
  readonly aoVoltar: () => void;
  readonly aoAvancar: () => void;
};

export function RodapeDaTransferencia({
  passo,
  oQueFalta,
  carregando,
  pedido,
  aoVoltar,
  aoAvancar,
}: PropsRodapeDaTransferencia) {
  const rotulo = passo === 'revisao' && pedido ? 'Pedir transferência' : ROTULOS[passo];
  return (
    <div className="flex items-center gap-2 border-t border-border bg-card px-4 pt-3 pb-4">
      {passo === 'origem' ? null : (
        <button type="button" onClick={aoVoltar} className={BOTAO_VOLTAR}>
          Voltar
        </button>
      )}
      <BotaoDeCampo onClick={aoAvancar} carregando={carregando} {...(oQueFalta === undefined ? {} : { oQueFalta })}>
        {rotulo}
      </BotaoDeCampo>
    </div>
  );
}
