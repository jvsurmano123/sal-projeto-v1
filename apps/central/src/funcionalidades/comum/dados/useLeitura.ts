import type { Resultado } from '@central/dominio';
import { useCallback, useEffect, useState } from 'react';

export type ErroDaLeitura = { readonly codigo: string; readonly motivo?: string };

export type SituacaoDaLeitura<T> =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'falhou'; readonly erro: ErroDaLeitura }
  | { readonly tipo: 'pronta'; readonly valor: T };

type LeituraGuardada<T> = { readonly origem: () => unknown; readonly situacao: SituacaoDaLeitura<T> };

export function useLeitura<T>(ler: () => Promise<Resultado<T, ErroDaLeitura>>) {
  const [guardada, setGuardada] = useState<LeituraGuardada<T>>({ origem: ler, situacao: { tipo: 'carregando' } });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    void ler().then((resultado) => {
      if (!ativo) return;
      setGuardada({
        origem: ler,
        situacao: resultado.ok ? { tipo: 'pronta', valor: resultado.valor } : { tipo: 'falhou', erro: resultado.erro },
      });
    });
    return () => {
      ativo = false;
    };
  }, [ler, tentativa]);

  const atualizar = useCallback(() => {
    setTentativa((anterior) => anterior + 1);
  }, []);

  const situacao: SituacaoDaLeitura<T> = guardada.origem === ler ? guardada.situacao : { tipo: 'carregando' };
  return { situacao, atualizar };
}
