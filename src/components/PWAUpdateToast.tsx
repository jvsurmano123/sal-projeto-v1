import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  aplicarAtualizacao,
  atualizacaoDisponivel,
  ouvirAtualizacao,
} from '@/lib/atualizacaoPwa';

/**
 * Aviso "Nova versão disponível". Fica montado na raiz do app (inclusive na tela de login)
 * e aparece quando o service worker novo terminou de baixar e está esperando.
 * "Agora não" esconde até a próxima abertura do app; a versão nova continua esperando.
 */
const PWAUpdateToast: React.FC = () => {
  const [disponivel, setDisponivel] = useState(atualizacaoDisponivel);
  const [dispensado, setDispensado] = useState(false);
  const [atualizando, setAtualizando] = useState(false);

  useEffect(() => ouvirAtualizacao(setDisponivel), []);

  if (!disponivel || dispensado) return null;

  const atualizar = async () => {
    setAtualizando(true);
    try {
      await aplicarAtualizacao();
    } catch {
      setAtualizando(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 left-1/2 z-[10000] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-none border border-signal bg-card p-3 text-card-foreground shadow-lg md:bottom-6"
    >
      <RefreshCw size={18} className="shrink-0 text-signal" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-tight">Nova versão disponível</p>
        <p className="text-xs text-muted-foreground leading-tight">
          Atualize para receber as correções mais recentes.
        </p>
      </div>
      <Button
        size="sm"
        className="shrink-0 rounded-none"
        onClick={atualizar}
        disabled={atualizando}
      >
        {atualizando ? 'Atualizando…' : 'Atualizar'}
      </Button>
      <button
        type="button"
        onClick={() => setDispensado(true)}
        aria-label="Agora não"
        className="shrink-0 p-1 text-muted-foreground hover:text-foreground"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
};

export default PWAUpdateToast;
