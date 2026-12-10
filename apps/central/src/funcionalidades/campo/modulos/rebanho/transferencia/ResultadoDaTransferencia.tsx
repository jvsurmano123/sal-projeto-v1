import type { LancadoNoAparelho, SituacaoNaFila } from '@central/aplicacao';
import { cn } from '@central/ui';
import { CircleCheck, CircleX, Clock, CloudUpload, FileWarning, type LucideIcon } from 'lucide-react';

export type PropsResultadoDaTransferencia = {
  readonly salvo: LancadoNoAparelho | null;
  readonly erro: string | null;
  readonly online: boolean;
  readonly situacao: SituacaoNaFila | null;
  readonly resumo: string;
  readonly aoCorrigir: () => void;
  readonly aoNova: () => void;
  readonly aoConcluir: () => void;
  readonly aoPendencias: () => void;
};

type Caso = {
  readonly icone: LucideIcon;
  readonly titulo: string;
  readonly texto: string;
  readonly faixa: string;
  readonly cor: string;
};

const TEXTO_AGUARDANDO =
  'O pedido ficou salvo no aparelho. Os animais continuam na origem até o capataz do destino receber; depois de dois dias, o gerente ou o dono também pode receber.';
const TEXTO_EM_REVISAO =
  'Outro celular mexeu neste lote. O admin ou o consultor vai decidir; os animais mudam de pasto só depois disso.';

function casoDoResultado({
  salvo,
  erro,
  online,
  situacao,
  resumo,
}: Pick<PropsResultadoDaTransferencia, 'salvo' | 'erro' | 'online' | 'situacao' | 'resumo'>): Caso {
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
      texto: TEXTO_AGUARDANDO,
      faixa: 'border-t-status-info',
      cor: 'text-status-info',
    };
  }
  if (situacao === 'aceito') {
    return {
      icone: CircleCheck,
      titulo: 'Transferência concluída',
      texto: resumo,
      faixa: 'border-t-status-ok',
      cor: 'text-status-ok',
    };
  }
  if (situacao === 'em_revisao') {
    return {
      icone: FileWarning,
      titulo: 'Em revisão',
      texto: TEXTO_EM_REVISAO,
      faixa: 'border-t-status-conflict',
      cor: 'text-status-conflict',
    };
  }
  if (online && situacao === 'aguardando_envio') {
    return {
      icone: FileWarning,
      titulo: 'Envio não confirmado',
      texto: 'A transferência está salva no aparelho, mas o servidor ainda não confirmou. Confira as pendências.',
      faixa: 'border-t-status-warning',
      cor: 'text-status-warning',
    };
  }
  return {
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
  situacao,
  resumo,
  aoCorrigir,
  aoNova,
  aoConcluir,
  aoPendencias,
}: PropsResultadoDaTransferencia) {
  const { icone: Icone, titulo, texto, faixa, cor } = casoDoResultado({ salvo, erro, online, situacao, resumo });
  const verPendencias = situacao === 'aguardando_envio' || situacao === 'em_revisao';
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
        <div className="flex flex-col gap-2">
          {verPendencias ? (
            <button type="button" onClick={aoPendencias} className={cn(BOTAO, 'border-2 border-foreground')}>
              Ver pendências
            </button>
          ) : null}
          <div className="flex gap-2">
            <button type="button" onClick={aoNova} className={cn(BOTAO, 'bg-primary text-primary-foreground')}>
              Nova transferência
            </button>
            <button type="button" onClick={aoConcluir} className={cn(BOTAO, 'border-2 border-input')}>
              Voltar ao início
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
