import type { GuiaDoCampo } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import { useCasosDoCampo } from '../../../dados/ProvedorDoCampo.tsx';
import type { GuiaDeExemplo } from './guias.ts';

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
  return { guias: reais ?? [], carregando: conexao === 'online' && reais === null };
}
