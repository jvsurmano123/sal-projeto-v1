/**
 * Faixa de aviso quando o app NÃO ficou pronto para funcionar sem internet (issue #9):
 * o registro do service worker falhou, a instalação falhou, ou ele não ficou ativo no prazo.
 * Antes, o app abria normalmente online e a falha só aparecia no campo, sem sinal.
 *
 * Fechar esconde só nesta sessão: volta na próxima abertura enquanto o problema continuar.
 */
import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useEstadoServiceWorker } from '@/hooks/useEstadoServiceWorker';
import { tentarDeNovoSw } from '@/lib/estadoServiceWorker';

const CHAVE_FECHADO = 'aviso-service-worker-fechado';

function lerFechado(): boolean {
  try {
    return sessionStorage.getItem(CHAVE_FECHADO) === '1';
  } catch {
    return false;
  }
}

export const AvisoServiceWorker: React.FC = () => {
  const estado = useEstadoServiceWorker();
  const [fechado, setFechado] = useState(lerFechado);
  const [tentando, setTentando] = useState(false);

  if ((estado !== 'erro' && estado !== 'nao-instalado') || fechado) return null;

  const tentar = async () => {
    setTentando(true);
    try {
      await tentarDeNovoSw(typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined);
    } finally {
      setTentando(false);
    }
  };

  const fechar = () => {
    try {
      sessionStorage.setItem(CHAVE_FECHADO, '1');
    } catch {
      /* sem sessionStorage: fecha só até recarregar */
    }
    setFechado(true);
  };

  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-0 z-[60] flex items-center gap-2 rounded-none border-b border-destructive bg-card px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-xs text-foreground sm:text-sm"
    >
      <p className="min-w-0 flex-1 leading-snug">
        Não foi possível preparar o app para uso offline. Sem sinal, ele pode não abrir.
      </p>
      <Button size="sm" className="rounded-none" onClick={() => void tentar()} disabled={tentando}>
        {tentando ? 'Tentando…' : 'Tentar de novo'}
      </Button>
      <button
        type="button"
        onClick={fechar}
        aria-label="Fechar aviso"
        className="shrink-0 p-1 text-muted-foreground hover:text-foreground"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
};
