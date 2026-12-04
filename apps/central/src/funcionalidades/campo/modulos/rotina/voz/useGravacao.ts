import type { RascunhoDaVoz } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../../../dados/ProvedorDoCampo.tsx';

export type FaseDaVoz =
  | { readonly tipo: 'inicio' }
  | { readonly tipo: 'gravando' }
  | { readonly tipo: 'guardado'; readonly segundos: number; readonly audioId: string | null }
  | { readonly tipo: 'rascunho'; readonly rascunho: RascunhoDaVoz };

const UM_SEGUNDO = 1000;

export function useGravacao(tela: string, conexao: 'online' | 'offline') {
  const { fazendaId } = useFazendaNoCampo();
  const { comecarGravacao, pararGravacao, transcreverPendentes, transcreverVoz } = useCasosDoCampo();
  const [fase, setFase] = useState<FaseDaVoz>({ tipo: 'inicio' });
  const [segundos, setSegundos] = useState(0);
  const gravando = fase.tipo === 'gravando';
  const guardado = fase.tipo === 'guardado' ? fase : null;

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
    void transcreverPendentes(fazendaId, tela).then(async (transcritos) => {
      const encontrado = transcritos.find(({ audio }) => audio.id === guardado.audioId);
      const rascunho = encontrado?.rascunho ?? (await transcreverVoz(tela, guardado.segundos));
      if (ativo) setFase({ tipo: 'rascunho', rascunho });
    });
    return () => {
      ativo = false;
    };
  }, [guardado, conexao, transcreverPendentes, transcreverVoz, fazendaId, tela]);

  return {
    fase,
    segundos,
    comecar: () => {
      setSegundos(0);
      setFase({ tipo: 'gravando' });
      void comecarGravacao();
    },
    parar: () => {
      const duracao = segundos;
      setFase({ tipo: 'guardado', segundos: duracao, audioId: null });
      void pararGravacao(fazendaId, duracao).then((audio) => {
        setFase((atual) => (atual.tipo === 'guardado' ? { ...atual, audioId: audio?.id ?? null } : atual));
      });
    },
  };
}
