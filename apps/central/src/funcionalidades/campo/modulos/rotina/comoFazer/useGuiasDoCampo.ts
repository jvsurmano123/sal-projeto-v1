import type { GuiaDoCampo } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import { useCasosDoCampo } from '../../../dados/ProvedorDoCampo.tsx';
import { GUIAS_DE_EXEMPLO, type GuiaDeExemplo } from './guias.ts';

function doGuiaReal(guia: GuiaDoCampo): GuiaDeExemplo {
  return {
    id: guia.id,
    titulo: guia.titulo,
    assunto: guia.titulo,
    referencia: guia.referencia,
    duracao: '',
    passos: guia.blocos.flatMap((bloco) => (bloco.tipo === 'passo' ? [bloco.texto] : [])),
    blocos: guia.blocos,
  };
}

export function useGuiasDoCampo(conexao: 'online' | 'offline'): {
  readonly guias: ReadonlyArray<GuiaDeExemplo>;
  readonly exemplo: boolean;
  readonly carregando: boolean;
} {
  const { lerGuiasDoCampo } = useCasosDoCampo();
  const [reais, setReais] = useState<ReadonlyArray<GuiaDeExemplo> | null>(null);
  useEffect(() => {
    if (conexao === 'offline') return undefined;
    let ativo = true;
    void lerGuiasDoCampo().then((guias) => {
      if (ativo) setReais(guias.map(doGuiaReal));
    });
    return () => {
      ativo = false;
    };
  }, [lerGuiasDoCampo, conexao]);
  if (reais !== null && reais.length > 0) return { guias: reais, exemplo: false, carregando: false };
  return { guias: GUIAS_DE_EXEMPLO, exemplo: true, carregando: conexao === 'online' && reais === null };
}
