import type { LancadoNoAparelho } from '@central/aplicacao';
import { cn } from '@central/ui';
import { CircleCheck, CircleX, Clock, CloudUpload, type LucideIcon } from 'lucide-react';

export type PropsResultadoDaTransferencia = {
  readonly salvo: LancadoNoAparelho | null;
  readonly erro: string | null;
  readonly online: boolean;
  readonly resumo: string;
  readonly aoCorrigir: () => void;
  readonly aoNova: () => void;
  readonly aoConcluir: () => void;
};

type Caso = {
  readonly icone: LucideIcon;
  readonly titulo: string;
  readonly texto: string;
  readonly faixa: string;
  readonly cor: string;
};

function casoDoResultado({
  salvo,
  erro,
  online,
  resumo,
}: Pick<PropsResultadoDaTransferencia, 'salvo' | 'erro' | 'online' | 'resumo'>): Caso {
  if (salvo === null) {
    return {
      icone: CircleX,
      titulo: 'Não foi possível transferir',
      texto: erro ?? 'Confira os dados e tente de novo.',
      faixa: 'border-t-status-danger',
      cor: 'text-status-danger',
    };
  }
  if (salvo.decisao === 'pode_com_aprovacao') {
    return {
      icone: Clock,
      titulo: 'Aguardando aprovação',
      texto: 'O pedido ficou salvo no aparelho. Os animais continuam na origem até o gestor aprovar.',
      faixa: 'border-t-status-info',
      cor: 'text-status-info',
    };
  }
  return online
    ? {
        icone: CircleCheck,
        titulo: 'Transferência concluída',
        texto: resumo,
        faixa: 'border-t-status-ok',
        cor: 'text-status-ok',
      }
    : {
        icone: CloudUpload,
        titulo: 'Salva no aparelho',
        texto: 'Vai ser enviada sozinha quando tiver sinal. Os animais só mudam de pasto depois do envio.',
        faixa: 'border-t-status-offline',
        cor: 'text-status-offline',
      };
}

const BOTAO =
  'flex h-13 min-w-0 flex-1 items-center justify-center px-2 text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-foreground';

export function ResultadoDaTransferencia({
  salvo,
  erro,
  online,
  resumo,
  aoCorrigir,
  aoNova,
  aoConcluir,
}: PropsResultadoDaTransferencia) {
  const { icone: Icone, titulo, texto, faixa, cor } = casoDoResultado({ salvo, erro, online, resumo });
  return (
    <section
      role={salvo === null ? 'alert' : 'status'}
      className={cn('flex flex-col gap-2.5 border-t-3 bg-card p-4', faixa)}
    >
      <div className="flex items-center gap-2.5">
        <Icone aria-hidden="true" size={24} strokeWidth={2} className={cn('shrink-0', cor)} />
        <h2 className="font-body text-lg leading-5.5 font-semibold">{titulo}</h2>
      </div>
      <p className="text-base leading-5">{texto}</p>
      {salvo === null ? (
        <button type="button" onClick={aoCorrigir} className={cn(BOTAO, 'bg-primary text-primary-foreground')}>
          Corrigir quantidades
        </button>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={aoNova} className={cn(BOTAO, 'bg-primary text-primary-foreground')}>
            Nova transferência
          </button>
          <button type="button" onClick={aoConcluir} className={cn(BOTAO, 'border-2 border-input')}>
            Voltar ao início
          </button>
        </div>
      )}
    </section>
  );
}
