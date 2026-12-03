import { BotaoDeCampo } from '@central/ui';
import type { PassoDaTransferencia } from './estadoDaTransferencia.ts';

const BOTAO_VOLTAR =
  'flex h-18 shrink-0 items-center justify-center border-2 border-input bg-card px-5 text-lg font-semibold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-foreground active:bg-secondary';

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
  readonly aoVoltar: () => void;
  readonly aoAvancar: () => void;
};

export function RodapeDaTransferencia({
  passo,
  oQueFalta,
  carregando,
  aoVoltar,
  aoAvancar,
}: PropsRodapeDaTransferencia) {
  return (
    <div className="flex items-center gap-3 border-t border-border bg-card px-4 pt-3 pb-4">
      <button type="button" onClick={aoVoltar} className={BOTAO_VOLTAR}>
        Voltar
      </button>
      <BotaoDeCampo onClick={aoAvancar} carregando={carregando} {...(oQueFalta === undefined ? {} : { oQueFalta })}>
        {ROTULOS[passo]}
      </BotaoDeCampo>
    </div>
  );
}
