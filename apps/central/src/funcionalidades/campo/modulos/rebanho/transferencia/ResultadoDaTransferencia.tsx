import type { LancadoNoAparelho } from '@central/aplicacao';
import { BotaoDeCampo, Botao } from '@central/ui';
import { CircleCheck, CircleX, Hourglass, Smartphone, type LucideIcon } from 'lucide-react';

export type PropsResultadoDaTransferencia = {
  readonly salvo: LancadoNoAparelho | null;
  readonly erro: string | null;
  readonly online: boolean;
  readonly aoCorrigir: () => void;
  readonly aoNova: () => void;
  readonly aoConcluir: () => void;
};

type Caso = { readonly icone: LucideIcon; readonly titulo: string; readonly texto: string; readonly cor: string };

function casoDoResultado({
  salvo,
  erro,
  online,
}: Pick<PropsResultadoDaTransferencia, 'salvo' | 'erro' | 'online'>): Caso {
  if (salvo === null) {
    return {
      icone: CircleX,
      titulo: 'Não foi possível transferir',
      texto: erro ?? 'Confira os dados e tente de novo.',
      cor: 'border-status-danger bg-status-danger-soft text-status-danger',
    };
  }
  if (salvo.decisao === 'pode_com_aprovacao') {
    return {
      icone: Hourglass,
      titulo: 'Aguardando aprovação',
      texto: 'O pedido ficou salvo no aparelho. A transferência só vale depois que o gestor aprovar.',
      cor: 'border-status-info bg-status-info-soft text-status-info',
    };
  }
  return online
    ? {
        icone: CircleCheck,
        titulo: 'Transferência registrada',
        texto: 'Salva no aparelho e já indo para a fazenda.',
        cor: 'border-status-ok bg-status-ok-soft text-status-ok',
      }
    : {
        icone: Smartphone,
        titulo: 'Salva no aparelho',
        texto: 'Sem sinal: vai para a fazenda quando conectar.',
        cor: 'border-status-offline bg-status-offline-soft text-status-offline',
      };
}

export function ResultadoDaTransferencia({
  salvo,
  erro,
  online,
  aoCorrigir,
  aoNova,
  aoConcluir,
}: PropsResultadoDaTransferencia) {
  const { icone: Icone, titulo, texto, cor } = casoDoResultado({ salvo, erro, online });
  return (
    <section role={salvo === null ? 'alert' : 'status'} className={`flex flex-col gap-3 border-2 p-4 ${cor}`}>
      <Icone aria-hidden="true" size={32} strokeWidth={2} />
      <h2 className="text-xl leading-6 font-semibold">{titulo}</h2>
      <p className="text-base leading-6 text-foreground">{texto}</p>
      {salvo === null ? (
        <BotaoDeCampo onClick={aoCorrigir}>Corrigir</BotaoDeCampo>
      ) : (
        <BotaoDeCampo onClick={aoConcluir}>Voltar ao rebanho</BotaoDeCampo>
      )}
      {salvo === null ? null : (
        <Botao variante="secundario" onClick={aoNova} className="min-h-12 w-full">
          Nova transferência
        </Botao>
      )}
    </section>
  );
}
