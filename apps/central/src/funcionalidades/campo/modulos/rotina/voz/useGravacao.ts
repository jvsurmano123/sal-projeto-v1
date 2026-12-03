import type { RascunhoDaVoz } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import { useCasosDoCampo } from '../../../dados/ProvedorDoCampo.tsx';

export type FaseDaVoz =
  | { readonly tipo: 'inicio' }
  | { readonly tipo: 'gravando' }
  | { readonly tipo: 'guardado'; readonly segundos: number }
  | { readonly tipo: 'rascunho'; readonly rascunho: RascunhoDaVoz };

const UM_SEGUNDO = 1000;

export function useGravacao(tela: string, conexao: 'online' | 'offline') {
  const { transcreverVoz } = useCasosDoCampo();
  const [fase, setFase] = useState<FaseDaVoz>({ tipo: 'inicio' });
  const [segundos, setSegundos] = useState(0);
  const gravando = fase.tipo === 'gravando';
  const guardado = fase.tipo === 'guardado' ? fase.segundos : null;

  useEffect(() => {
    if (!gravando) return undefined;
    const relogio = setInterval(() => {
      setSegundos((atual) => atual + 1);
    }, UM_SEGUNDO);
    return () => {
      clearInterval(relogio);
    };
  }, [gravando]);

  useEffect(() => {
    if (guardado === null || conexao === 'offline') return undefined;
    let ativo = true;
    void transcreverVoz(tela, guardado).then((rascunho) => {
      if (ativo) setFase({ tipo: 'rascunho', rascunho });
    });
    return () => {
      ativo = false;
    };
  }, [guardado, conexao, transcreverVoz, tela]);

  return {
    fase,
    segundos,
    comecar: () => {
      setSegundos(0);
      setFase({ tipo: 'gravando' });
    },
    parar: () => {
      setFase({ tipo: 'guardado', segundos });
    },
  };
}
