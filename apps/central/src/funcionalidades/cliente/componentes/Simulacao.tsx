import { useCallback, useState, type ReactNode } from 'react';

export function AvisoDeSimulacao() {
  return (
    <p role="status" className="text-[13px] leading-[18px] font-medium text-status-info">
      Simulado: nada foi gravado (dados de exemplo)
    </p>
  );
}

export function useSimulacaoDeGravacao(): { readonly aviso: ReactNode; readonly simular: () => void } {
  const [feita, setFeita] = useState<'sim' | 'nao'>('nao');
  const simular = useCallback(() => {
    setFeita('sim');
  }, []);
  return { aviso: feita === 'sim' ? <AvisoDeSimulacao /> : null, simular };
}
