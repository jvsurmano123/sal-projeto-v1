import { BotaoDeCampo, Botao } from '@central/ui';
import type { LancadoNoAparelho } from '@central/aplicacao';
import { CircleCheck, Hourglass } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';

export type PropsResultadoSalvo = {
  readonly resumo: string;
  readonly salvo: LancadoNoAparelho;
  readonly aoLancarOutro: () => void;
};

export function ResultadoSalvo({ resumo, salvo, aoLancarOutro }: PropsResultadoSalvo) {
  const navegar = useNavigate();
  const { fazendaId, online } = useFazendaNoCampo();
  const aprovacao = salvo.decisao === 'pode_com_aprovacao';
  const Icone = aprovacao ? Hourglass : CircleCheck;
  return (
    <section
      role="status"
      className="flex flex-col gap-3 border-2 border-status-ok bg-status-ok-soft p-4 text-status-ok"
    >
      <Icone aria-hidden="true" size={32} strokeWidth={2} />
      <h2 className="text-xl leading-6 font-semibold">Salvo no aparelho</h2>
      <p className="text-base leading-6 text-foreground">{resumo}</p>
      {aprovacao ? (
        <p className="text-base leading-6 font-semibold text-foreground">
          Precisa de aprovação: o gestor vai conferir antes de valer.
        </p>
      ) : null}
      <p className="text-base leading-6 text-foreground">
        {online ? 'Enviando agora.' : 'Sem sinal: vai para a fazenda quando conectar.'}
      </p>
      <BotaoDeCampo
        onClick={() => {
          void navegar(`/campo/${fazendaId}/rebanho`);
        }}
      >
        Voltar ao rebanho
      </BotaoDeCampo>
      <Botao variante="secundario" onClick={aoLancarOutro} className="min-h-12 w-full">
        Lançar outro
      </Botao>
    </section>
  );
}
