/**
 * Estado vazio (DESIGN.md §13) das telas de campo quando o aparelho nunca
 * recebeu o pacote de campo e está sem internet.
 */
import { CloudOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export const TITULO_SEM_DADOS_DO_CAMPO = 'Sem dados do campo neste aparelho.';
export const DESCRICAO_SEM_DADOS_DO_CAMPO = 'Conecte-se para preparar.';

export function SemDadosDoCampo({ className }: { className?: string }) {
  return (
    <section
      aria-live="polite"
      className={cn(
        'flex flex-col items-center gap-3 rounded-none border border-border bg-card px-6 py-12 text-center',
        className,
      )}
    >
      <CloudOff size={48} strokeWidth={1.5} aria-hidden="true" className="text-border" />
      <h2 className="font-display text-xl font-bold text-foreground">{TITULO_SEM_DADOS_DO_CAMPO}</h2>
      <p className="font-body text-base text-muted-foreground">{DESCRICAO_SEM_DADOS_DO_CAMPO}</p>
    </section>
  );
}
