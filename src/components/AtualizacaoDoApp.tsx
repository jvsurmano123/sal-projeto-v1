import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { pedirAviso, verificarAtualizacao, type ResultadoVerificacao } from '@/lib/atualizacaoPwa';
import { VERSAO_APP } from '@/lib/versaoApp';

const MENSAGENS: Record<ResultadoVerificacao, string> = {
  nova: 'Há uma versão nova. O aviso de atualização está na parte de baixo da tela.',
  baixando: 'Baixando a versão nova. O aviso aparece quando terminar.',
  atual: 'Você já está na versão mais recente.',
  offline: 'Sem internet agora. Tente de novo quando houver sinal.',
  indisponivel: 'A verificação só funciona no app instalado ou aberto pelo navegador com o modo offline ativo.',
  erro: 'Não foi possível verificar agora. Tente de novo em instantes.',
};

/** Ajustes: versão em uso e verificação manual de atualização (nunca troca a versão sozinha). */
export const AtualizacaoDoApp: React.FC = () => {
  const [verificando, setVerificando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoVerificacao | null>(null);

  const verificar = async () => {
    setVerificando(true);
    try {
      const r = await verificarAtualizacao();
      setResultado(r);
      if (r === 'nova') pedirAviso();
    } finally {
      setVerificando(false);
    }
  };

  return (
    <section aria-labelledby="atualizacao-app-titulo" className="mt-8 border border-border bg-card p-4">
      <h2 id="atualizacao-app-titulo" className="text-sm font-bold text-foreground">
        Versão do aplicativo
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Versão em uso: <span className="font-mono text-foreground">{VERSAO_APP}</span>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" className="rounded-none" onClick={verificar} disabled={verificando}>
          <RefreshCw size={14} className={verificando ? 'animate-spin' : undefined} aria-hidden="true" />
          {verificando ? 'Verificando…' : 'Verificar atualização'}
        </Button>
        <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
          {resultado ? MENSAGENS[resultado] : ''}
        </p>
      </div>
    </section>
  );
};
