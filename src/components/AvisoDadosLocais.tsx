/**
 * Aviso das telas de gestão quando os dados vêm do banco do aparelho (pacote
 * de campo) e não do servidor: selo de idade + o que fica de fora offline.
 */
import { cn } from '@/lib/utils';
import type { Escopo } from '@/lib/bancoLocal';
import { SeloIdadeDados } from '@/components/SeloIdadeDados';

interface AvisoDadosLocaisProps {
  escopo: Escopo | null;
  /** Mostra o aviso só quando a tela está lendo do aparelho. */
  visivel: boolean;
  /** Ex.: "Offline: mostrando os últimos 60 dias salvos no aparelho." */
  mensagem?: string;
  className?: string;
}

export function AvisoDadosLocais({
  escopo,
  visivel,
  mensagem = 'Offline: mostrando os dados salvos no aparelho.',
  className,
}: AvisoDadosLocaisProps) {
  if (!visivel) return null;
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 border border-border bg-secondary px-3 py-2 font-body text-sm text-muted-foreground',
        className,
      )}
    >
      <SeloIdadeDados escopo={escopo} />
      <span>{mensagem}</span>
    </div>
  );
}
