import { TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { enderecoDaRevisao } from '../caminhos.ts';
import { useRevisaoDaImportacao } from '../dados/ProvedorDaRevisaoDaImportacao.tsx';
import { plural } from '../textos.ts';

export const prancheta = 'T-285' as const;

export function PendenciasDaImportacao({ fazendaId }: { readonly fazendaId: string }) {
  const { leitura } = useRevisaoDaImportacao();
  if (leitura.tipo !== 'pronta' || leitura.revisao.situacao !== 'em_revisao') return null;
  return (
    <p role="status" aria-live="polite" className="flex items-center gap-2 font-body text-sm leading-5 text-foreground">
      <TriangleAlert aria-hidden="true" className="size-4 shrink-0 text-status-warning" />
      <span className="tabular-nums">
        Revisão da importação · faltam {plural(leitura.revisao.faltam, 'item', 'itens')}
      </span>
      <Link to={enderecoDaRevisao(fazendaId)} className="font-medium text-primary hover:underline">
        Revisar
      </Link>
    </p>
  );
}
