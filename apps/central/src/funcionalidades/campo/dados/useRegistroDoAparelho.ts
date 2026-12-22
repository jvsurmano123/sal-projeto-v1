import type { EstadoDoRegistro } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';

export type RegistroLido = 'lendo' | EstadoDoRegistro;

export function useRegistroDoAparelho(): RegistroLido {
  const { lerRegistroDoAparelho, observarRegistroDoAparelho } = useCasosDoCampo();
  const [registro, setRegistro] = useState<RegistroLido>('lendo');
  useEffect(() => {
    let leituraAtual = 0;
    const reler = () => {
      leituraAtual += 1;
      const estaLeitura = leituraAtual;
      void lerRegistroDoAparelho()
        .catch(() => null)
        .then((lido) => {
          if (estaLeitura === leituraAtual) setRegistro(lido ?? 'tentando');
        });
    };
    const parar = observarRegistroDoAparelho(reler);
    reler();
    return () => {
      leituraAtual += 1;
      parar();
    };
  }, [lerRegistroDoAparelho, observarRegistroDoAparelho]);
  return registro;
}
