import { useCallback, useState } from 'react';

export function useValores<T extends object>(inicial: T) {
  const [valores, setValores] = useState<T>(inicial);
  const mudar = useCallback((mudanca: Partial<T>) => {
    setValores((atual) => ({ ...atual, ...mudanca }));
  }, []);
  const limpar = useCallback(() => {
    setValores(inicial);
  }, [inicial]);
  return { valores, mudar, limpar };
}
