import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCasosDoCampo, useRascunhosDoAparelho } from './ProvedorDoCampo.tsx';

export function useSaidaDoCampo() {
  const { sairDoCampo } = useCasosDoCampo();
  const { esquecer, temSoNaMemoria } = useRascunhosDoAparelho();
  const navegar = useNavigate();
  const [saida, setSaida] = useState<'parada' | 'saindo' | 'falhou'>('parada');
  const sair = async () => {
    setSaida('saindo');
    try {
      await sairDoCampo();
      esquecer();
      await navegar('/entrar?voltar=%2Fcampo');
      setSaida('parada');
    } catch {
      setSaida('falhou');
    }
  };
  return { saida, sair, vaiPerder: temSoNaMemoria() };
}
