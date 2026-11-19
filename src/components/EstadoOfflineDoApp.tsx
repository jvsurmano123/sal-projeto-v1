/** Estado do shell offline (service worker) para Ajustes e "Pronto para o campo" (issue #9). */
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useEstadoServiceWorker } from '@/hooks/useEstadoServiceWorker';
import { errosRegistrados, tentarDeNovoSw, type EstadoSw } from '@/lib/estadoServiceWorker';

const ROTULO_ESTADO_SW: Record<EstadoSw, { titulo: string; detalhe: string }> = {
  verificando: { titulo: 'Verificando…', detalhe: 'Conferindo se o app já abre sem internet.' },
  ativo: { titulo: 'Ativo', detalhe: 'O app abre sem internet neste aparelho.' },
  'nao-instalado': {
    titulo: 'Não instalado',
    detalhe: 'O app ainda não ficou pronto para abrir sem internet. Conecte-se ao Wi-Fi e tente de novo.',
  },
  erro: {
    titulo: 'Com erro',
    detalhe: 'A preparação para uso offline falhou. Conecte-se à internet e tente de novo.',
  },
  'sem-suporte': {
    titulo: 'Indisponível',
    detalhe: 'Este navegador não permite abrir o app sem internet. Use o Chrome ou o Safari atualizado.',
  },
};

export const EstadoOfflineDoApp: React.FC = () => {
  const estado = useEstadoServiceWorker();
  const [tentando, setTentando] = useState(false);
  const rotulo = ROTULO_ESTADO_SW[estado];
  const ultimoErro = estado === 'erro' || estado === 'nao-instalado' ? errosRegistrados()[0] : undefined;

  const tentar = async () => {
    setTentando(true);
    try {
      await tentarDeNovoSw(typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined);
    } finally {
      setTentando(false);
    }
  };

  return (
    <div className="flex flex-col gap-2" data-testid="estado-offline-app">
      <p className="text-base">
        Modo offline: <span className="font-medium">{rotulo.titulo}</span>
      </p>
      <p className="text-sm text-muted-foreground">{rotulo.detalhe}</p>
      {ultimoErro && (
        <p className="text-xs text-muted-foreground">
          Último erro registrado ({new Date(ultimoErro.em).toLocaleString('pt-BR')}): {ultimoErro.mensagem}
        </p>
      )}
      {(estado === 'erro' || estado === 'nao-instalado') && (
        <div>
          <Button size="sm" variant="outline" className="rounded-none" onClick={() => void tentar()} disabled={tentando}>
            {tentando ? 'Tentando…' : 'Preparar para uso offline de novo'}
          </Button>
        </div>
      )}
    </div>
  );
};
