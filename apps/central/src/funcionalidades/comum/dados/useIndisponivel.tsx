import { useCallback, useState, type ReactNode } from 'react';
import { Indisponivel } from '../componentes/Indisponivel.tsx';

export function useIndisponivel(motivo: string): { readonly aviso: ReactNode; readonly tentar: () => void } {
  const [tentou, setTentou] = useState<'sim' | 'nao'>('nao');
  const tentar = useCallback(() => {
    setTentou('sim');
  }, []);
  return { aviso: tentou === 'sim' ? <Indisponivel motivo={motivo} /> : null, tentar };
}
