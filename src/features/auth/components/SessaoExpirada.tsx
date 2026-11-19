import React, { useState } from 'react';
import { Download, Loader2, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { baixarPendencias } from '@/features/pendencias/lib/exportar';
import { LIMITE_MAXIMO_DIAS, LIMITE_OFFLINE_DIAS } from '../usuarioLocal';

interface SessaoExpiradaProps {
  /** Tenta revalidar com o servidor (precisa de internet). */
  onTentarDeNovo: () => void | Promise<void>;
}

/**
 * Tela de "sessão expirada" (#20): o aparelho ficou mais de 7 dias sem
 * confirmar com o servidor quem é a pessoa e qual o seu cargo. As telas só
 * voltam depois de conectar à internet. Dá para exportar os lançamentos
 * pendentes antes (depois de 30 dias sem conexão os dados locais são apagados).
 */
export const SessaoExpirada: React.FC<SessaoExpiradaProps> = ({ onTentarDeNovo }) => {
  const [tentando, setTentando] = useState(false);
  const [exportando, setExportando] = useState(false);

  const tentar = async () => {
    setTentando(true);
    try {
      await onTentarDeNovo();
    } finally {
      setTentando(false);
    }
  };

  const exportar = async () => {
    setExportando(true);
    try {
      const nome = await baixarPendencias();
      toast.success(`Arquivo ${nome} gerado.`);
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : 'Não foi possível exportar as pendências.');
    } finally {
      setExportando(false);
    }
  };

  return (
    <div
      role="alert"
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center font-body"
    >
      <ShieldAlert size={40} className="text-muted-foreground" aria-hidden="true" />
      <h1 className="font-display text-2xl font-bold text-foreground">Sessão expirada</h1>
      <p className="max-w-md text-muted-foreground">
        Este aparelho ficou mais de {LIMITE_OFFLINE_DIAS} dias sem confirmar o seu acesso com o servidor.
        Conecte-se à internet para continuar. Se passar de {LIMITE_MAXIMO_DIAS} dias sem conexão, os dados
        deste aparelho serão apagados.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button className="min-h-11 rounded-none" onClick={tentar} disabled={tentando}>
          {tentando && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
          {tentando ? 'Conectando...' : 'Tentar de novo'}
        </Button>
        <Button variant="outline" className="min-h-11 gap-2 rounded-none" onClick={exportar} disabled={exportando}>
          <Download size={16} aria-hidden="true" />
          {exportando ? 'Exportando…' : 'Exportar pendências'}
        </Button>
      </div>
    </div>
  );
};
