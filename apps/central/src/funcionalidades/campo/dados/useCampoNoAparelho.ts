import type { CampoNoAparelho } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';

export type LeituraDoAparelho =
  | { readonly tipo: 'lendo' }
  | { readonly tipo: 'sem_dados' }
  | { readonly tipo: 'pronta'; readonly campo: CampoNoAparelho };

export function useCampoNoAparelho(fazendaId: string): LeituraDoAparelho {
  const { lerCampo, observarCampo } = useCasosDoCampo();
  const [leitura, setLeitura] = useState<LeituraDoAparelho>({ tipo: 'lendo' });
  useEffect(() => {
    let ativo = true;
    const ler = () => {
      lerCampo(fazendaId).then(
        (campo) => {
          if (ativo) setLeitura(campo === null ? { tipo: 'sem_dados' } : { tipo: 'pronta', campo });
        },
        () => undefined,
      );
    };
    ler();
    const parar = observarCampo(ler);
    return () => {
      ativo = false;
      parar();
    };
  }, [lerCampo, observarCampo, fazendaId]);
  return leitura;
}
