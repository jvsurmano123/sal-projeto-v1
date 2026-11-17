/**
 * Estado vazio (DESIGN.md §13) das telas que leem do banco local quando o
 * aparelho nunca recebeu o pacote de campo e não consegue baixar agora. Fica
 * no lugar da lista vazia, para o peão saber que precisa conectar antes de ir
 * para o pasto.
 */
import { CloudOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const TITULO_SEM_DADOS_DO_CAMPO = 'Sem dados do campo neste aparelho.';
export const DESCRICAO_SEM_DADOS_DO_CAMPO = 'Conecte-se para preparar.';

interface SemDadosDoCampoProps {
  /** Baixar o pacote de novo (mostra o botão "Tentar de novo"). */
  onTentarDeNovo?: () => void;
  /** Versão compacta, para ficar acima de um menu. */
  compacto?: boolean;
  className?: string;
}

export function SemDadosDoCampo({ onTentarDeNovo, compacto, className }: SemDadosDoCampoProps) {
  return (
    <section
      aria-live="polite"
      className={cn(
        'flex flex-col items-center text-center rounded-none border border-border bg-card',
        compacto ? 'gap-2 px-4 py-5' : 'gap-3 px-6 py-12',
        className,
      )}
    >
      <CloudOff size={compacto ? 24 : 48} strokeWidth={1.5} aria-hidden="true" className="text-muted-foreground" />
      <h2 className={cn('font-display font-bold text-foreground', compacto ? 'text-base' : 'text-xl')}>
        {TITULO_SEM_DADOS_DO_CAMPO}
      </h2>
      <p className="font-body text-sm text-muted-foreground">{DESCRICAO_SEM_DADOS_DO_CAMPO}</p>
      {onTentarDeNovo && (
        <Button
          type="button"
          onClick={onTentarDeNovo}
          className="mt-2 min-h-12 rounded-none bg-primary text-primary-foreground hover:bg-primary/90"
        >
          Tentar de novo
        </Button>
      )}
    </section>
  );
}
