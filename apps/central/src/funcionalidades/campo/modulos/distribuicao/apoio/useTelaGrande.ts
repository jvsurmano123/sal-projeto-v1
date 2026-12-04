import { useEffect, useState } from 'react';

const CONSULTA = '(min-width: 1024px)';

function consultaDoNavegador(): MediaQueryList | null {
  return typeof window === 'undefined' || typeof window.matchMedia !== 'function' ? null : window.matchMedia(CONSULTA);
}

export function useTelaGrande(): boolean {
  const [grande, setGrande] = useState(() => consultaDoNavegador()?.matches === true);
  useEffect(() => {
    const consulta = consultaDoNavegador();
    if (consulta === null) return undefined;
    const aoMudar = () => {
      setGrande(consulta.matches);
    };
    aoMudar();
    consulta.addEventListener('change', aoMudar);
    return () => {
      consulta.removeEventListener('change', aoMudar);
    };
  }, []);
  return grande;
}
