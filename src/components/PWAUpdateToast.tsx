import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  aplicarAtualizacao,
  atualizacaoDisponivel,
  ouvirAtualizacao,
} from '@/lib/atualizacaoPwa';
import { podeAtualizar } from '@/lib/podeAtualizar';

/** Disparado quando uma fila termina de enviar (ver App.tsx / outbox). */
const EVENTO_DADOS_SINCRONIZADOS = 'app:data-synced';
/** Enquanto houver pendências, reavalia a cada minuto. */
export const INTERVALO_REAVALIACAO_PENDENCIAS_MS = 60 * 1000;

/**
 * Aviso "Nova versão disponível". Fica montado na raiz do app (inclusive na tela de login)
 * e aparece quando o service worker novo terminou de baixar e está esperando.
 * "Agora não" esconde até a próxima abertura do app; a versão nova continua esperando.
 *
 * Só aparece quando não há registros esperando envio (`podeAtualizar()`): trocar de
 * versão recarrega a página, e o código novo pode ler as filas de outro jeito. Com
 * pendências, reavalia quando uma fila termina de enviar e a cada minuto.
 */
const PWAUpdateToast: React.FC = () => {
  const [disponivel, setDisponivel] = useState(atualizacaoDisponivel);
  const [dispensado, setDispensado] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  /** `true` quando não há nada esperando envio. */
  const [liberado, setLiberado] = useState(false);

  useEffect(() => ouvirAtualizacao(setDisponivel), []);

  useEffect(() => {
    if (!disponivel || dispensado || liberado) return;
    let ativo = true;
    const reavaliar = () => {
      void podeAtualizar().then((ok) => {
        if (ativo && ok) setLiberado(true);
      });
    };
    reavaliar();
    const timer = setInterval(reavaliar, INTERVALO_REAVALIACAO_PENDENCIAS_MS);
    window.addEventListener(EVENTO_DADOS_SINCRONIZADOS, reavaliar);
    return () => {
      ativo = false;
      clearInterval(timer);
      window.removeEventListener(EVENTO_DADOS_SINCRONIZADOS, reavaliar);
    };
  }, [disponivel, dispensado, liberado]);

  if (!disponivel || dispensado || !liberado) return null;

  const atualizar = async () => {
    setAtualizando(true);
    // Pode ter surgido registro novo desde que o aviso apareceu.
    if (!(await podeAtualizar())) {
      setAtualizando(false);
      setLiberado(false);
      toast.warning('Envie os registros pendentes antes de atualizar', {
        description: 'O aviso de versão nova volta quando tudo for enviado.',
      });
      return;
    }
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
