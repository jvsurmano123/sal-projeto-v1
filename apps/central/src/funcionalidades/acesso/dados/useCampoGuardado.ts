import { useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

const PRAZO_DA_CONFERENCIA_EM_MS = 5000;

export type CampoGuardado = 'lendo' | 'guardado' | 'nenhum';

export function useCampoGuardado(): CampoGuardado {
  const { temCampoGuardado } = useCasosDeUso();
  const [campo, setCampo] = useState<CampoGuardado>('lendo');
  useEffect(() => {
    let ativo = true;
    void temCampoGuardado()
      .catch(() => false)
      .then((tem) => {
        if (ativo) setCampo(tem ? 'guardado' : 'nenhum');
      });
    return () => {
      ativo = false;
    };
  }, [temCampoGuardado]);
  return campo;
}

export function useConferenciaDemorada(): boolean {
  const [demorou, setDemorou] = useState(() => !window.navigator.onLine);
  useEffect(() => {
    const espera = setTimeout(() => {
      setDemorou(true);
    }, PRAZO_DA_CONFERENCIA_EM_MS);
    return () => {
      clearTimeout(espera);
    };
  }, []);
  return demorou;
}
