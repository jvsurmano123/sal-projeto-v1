import React from 'react';
import { CheckCircle, XCircle, RefreshCw, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * - `concluida`: o servidor moveu os animais.
 * - `aguardando_aprovacao`: foi para os capatazes do retiro de destino; nada foi movido ainda.
 * - `offline`: salva na fila, será enviada quando houver conexão.
 * - `erro`: o servidor recusou ou houve falha.
 */
export type TransferResultStatus = 'concluida' | 'aguardando_aprovacao' | 'offline' | 'erro';

interface TransferResultProps {
  status: TransferResultStatus;
  errorMessage?: string;
  /** Nome do retiro de destino, para o texto de "aguardando aprovação". */
  retiroDestinoNome?: string;
  onNewTransfer: () => void;
  onBackToPastures: () => void;
}

const TransferResult: React.FC<TransferResultProps> = ({
  status,
  errorMessage,
  retiroDestinoNome,
  onNewTransfer,
  onBackToPastures,
}) => {
  return (
    <div
      className="flex flex-col items-center justify-center py-12 px-6 text-center"
      role="status"
      data-status={status}
    >
      {status === 'concluida' && (
        <>
          <CheckCircle size={80} className="text-success mb-6" aria-hidden="true" />
          <h2 className="text-[28px] font-extrabold text-foreground m-0 mb-3">
            Transferência Concluída!
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground m-0 mb-8 max-w-[400px]">
            Os animais foram transferidos com sucesso para o(s) pasto(s) de destino.
          </p>
        </>
      )}

      {status === 'aguardando_aprovacao' && (
        <>
          <Clock size={80} className="text-accent mb-6" aria-hidden="true" />
          <h2 className="text-[28px] font-extrabold text-foreground m-0 mb-3">
            Aguardando aprovação
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground m-0 mb-3 max-w-[400px]">
            O pedido foi enviado para os capatazes do retiro de destino
            {retiroDestinoNome ? ` (${retiroDestinoNome})` : ''}. Eles precisam aprovar e escolher
            os pastos que vão receber o gado.
          </p>
          <p className="text-base leading-relaxed text-foreground font-semibold m-0 mb-8 max-w-[400px]">
            Os animais ainda não foram movidos: eles continuam no pasto de origem até a aprovação.
          </p>
        </>
      )}

      {status === 'offline' && (
        <>
          <RefreshCw size={80} className="text-accent mb-6" aria-hidden="true" />
          <h2 className="text-[28px] font-extrabold text-foreground m-0 mb-3">
            Transferência Salva!
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground m-0 mb-8 max-w-[400px]">
            A transferência foi salva no aparelho e será enviada automaticamente quando você
            estiver online. Os animais só mudam de pasto depois do envio.
          </p>
        </>
      )}

      {status === 'erro' && (
        <>
          <XCircle size={80} className="text-destructive mb-6" aria-hidden="true" />
          <h2 className="text-[28px] font-extrabold text-foreground m-0 mb-3">
            Não foi possível transferir
          </h2>
          <p className="text-base leading-relaxed text-destructive m-0 mb-8 max-w-[400px]">
            {errorMessage ||
              'Ocorreu um erro ao processar a transferência. Verifique os dados e tente novamente.'}
          </p>
        </>
      )}

      <div className="flex flex-col sm:flex-row gap-3 w-full max-w-[400px]">
        <Button
          variant="outline"
          className="flex-1 gap-2 py-3 rounded-none font-bold"
          onClick={onNewTransfer}
        >
          <span>Nova Transferência</span>
        </Button>
        <Button
          className="flex-1 gap-2 py-3 rounded-none font-bold bg-primary text-primary-foreground hover:bg-signal/90"
          onClick={onBackToPastures}
        >
          <span>Voltar para Pastos</span>
        </Button>
      </div>
    </div>
  );
};

export default TransferResult;
