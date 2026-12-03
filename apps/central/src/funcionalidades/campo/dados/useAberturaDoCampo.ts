import type { AberturaDoCampo } from '@central/aplicacao';
import { useCallback, useEffect, useState } from 'react';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';

export type LeituraDaAbertura = { readonly tipo: 'abrindo' } | AberturaDoCampo;

export function useAberturaDoCampo() {
  const { abrirCampo } = useCasosDoCampo();
  const [leitura, setLeitura] = useState<LeituraDaAbertura>({ tipo: 'abrindo' });
  useEffect(() => {
    void abrirCampo().then(setLeitura);
  }, [abrirCampo]);
  const tentarDeNovo = useCallback(() => {
    setLeitura({ tipo: 'abrindo' });
    void abrirCampo().then(setLeitura);
  }, [abrirCampo]);
  return { leitura, tentarDeNovo };
}
