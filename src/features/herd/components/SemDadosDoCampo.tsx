import React from 'react';
import { WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface SemDadosDoCampoProps {
  /** Baixar o pacote de novo (mostra o botão "Tentar de novo"). */
  onTentarDeNovo?: () => void;
  /** Versão compacta, para ficar acima de um menu. */
  compacto?: boolean;
  className?: string;
}

/**
 * Estado vazio de quando o aparelho nunca recebeu o pacote de campo e não
 * consegue baixar agora. Fica no lugar da lista vazia, para o peão saber que
 * precisa conectar antes de ir para o pasto.
 */
export const SemDadosDoCampo: React.FC<SemDadosDoCampoProps> = ({ onTentarDeNovo, compacto, className }) => (
  <div
    role="status"
    className={cn(
      'flex flex-col items-center text-center border border-border bg-card rounded-none',
      compacto ? 'gap-2 px-4 py-5' : 'gap-3 px-6 py-16',
      className,
    )}
  >
    <WifiOff size={compacto ? 24 : 40} strokeWidth={1.5} className="text-muted-foreground" aria-hidden="true" />
    <p className={cn('font-display font-bold text-foreground', compacto ? 'text-base' : 'text-xl')}>
      Sem dados do campo neste aparelho.
    </p>
    <p className="font-body text-sm text-muted-foreground">Conecte-se para preparar.</p>
    {onTentarDeNovo && (
      <Button
        type="button"
        onClick={onTentarDeNovo}
        className="mt-2 min-h-11 rounded-none bg-primary text-primary-foreground hover:bg-primary/90"
      >
        Tentar de novo
      </Button>
    )}
  </div>
);
