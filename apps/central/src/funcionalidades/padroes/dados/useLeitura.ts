import type { Resultado } from '@central/dominio';
import { useEffect, useState } from 'react';

export type EstadoDaLeitura<T, E> =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'falhou'; readonly erro: E }
  | { readonly tipo: 'pronta'; readonly valor: T };

export function useLeitura<T, E>(ler: () => Promise<Resultado<T, E>>) {
  const [estado, setEstado] = useState<EstadoDaLeitura<T, E>>({ tipo: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    void ler().then((resultado) => {
      if (!ativo) return;
      setEstado(resultado.ok ? { tipo: 'pronta', valor: resultado.valor } : { tipo: 'falhou', erro: resultado.erro });
    });
    return () => {
      ativo = false;
    };
  }, [ler, tentativa]);

  return {
    leitura: estado,
    recarregar: () => {
      setTentativa((anterior) => anterior + 1);
    },
    tentarDeNovo: () => {
      setEstado({ tipo: 'carregando' });
      setTentativa((anterior) => anterior + 1);
    },
  };
}
