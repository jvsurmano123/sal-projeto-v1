import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CloudUpload } from 'lucide-react';
import { AVISO_OUTBOX } from '@/lib/outbox';
import { usePendencias } from '@/hooks/usePendencias';
import { textoAguardando, textoComProblema } from '../lib/textos';

/**
 * Contador global de pendências da outbox, visível em todas as telas logadas.
 * "N aguardando envio · N com problema", com link para /pendencias.
 * Não mostra nada quando não há pendências.
 */
export const ContadorPendencias: React.FC = () => {
  const { resumo } = usePendencias();
  const { aguardando, comProblema, total } = resumo;
  const muitoAcumulado = aguardando >= AVISO_OUTBOX;
  const temProblema = comProblema > 0;

  return (
    // A região viva fica sempre montada para o leitor de tela anunciar mudanças.
    <div role="status" aria-live="polite" aria-atomic="true">
      {total > 0 && (
        <Link
          to="/pendencias"
          data-testid="contador-pendencias"
          className={`flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 border-b px-4 py-2 font-body text-sm transition-colors duration-200 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
            temProblema || muitoAcumulado
              ? 'border-destructive/40 bg-destructive/5'
              : 'border-border bg-secondary'
          }`}
        >
          {temProblema ? (
            <AlertTriangle size={16} aria-hidden="true" className="shrink-0 text-destructive" />
          ) : (
            <CloudUpload size={16} aria-hidden="true" className="shrink-0 text-muted-foreground" />
          )}
          <span className="font-medium text-foreground">{textoAguardando(aguardando)}</span>
          <span aria-hidden="true" className="text-muted-foreground">·</span>
          <span className={temProblema ? 'font-semibold text-destructive' : 'text-muted-foreground'}>
            {textoComProblema(comProblema)}
          </span>
          {muitoAcumulado && (
            <span className="basis-full font-semibold text-destructive md:basis-auto">
              Muitos lançamentos acumulados. Conecte o aparelho à internet para enviar.
            </span>
          )}
          <span className="ml-auto font-medium text-signal underline-offset-4 hover:underline">
            Ver pendências
          </span>
        </Link>
      )}
    </div>
  );
};
