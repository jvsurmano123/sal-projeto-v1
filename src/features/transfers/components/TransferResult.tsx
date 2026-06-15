import React from 'react';
import { CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TransferResultProps {
  success: boolean;
  offline?: boolean;
  errorMessage?: string;
  onNewTransfer: () => void;
  onBackToPastures: () => void;
}

const TransferResult: React.FC<TransferResultProps> = ({
  success,
  offline = false,
  errorMessage,
  onNewTransfer,
  onBackToPastures,
}) => {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
      {success ? (
        <>
          {offline ? (
            <RefreshCw size={80} className="text-warning mb-6" />
          ) : (
            <CheckCircle size={80} className="text-success mb-6" />
          )}
          <h2 className="text-[28px] font-extrabold text-foreground m-0 mb-3">
            {offline ? 'Transferência Salva!' : 'Transferência Concluída!'}
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground m-0 mb-8 max-w-[400px]">
            {offline
              ? 'A transferência foi salva e será sincronizada automaticamente quando você estiver online.'
              : 'Os animais foram transferidos com sucesso para o(s) pasto(s) de destino.'}
          </p>
        </>
      ) : (
        <>
          <XCircle size={80} className="text-destructive mb-6" />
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
