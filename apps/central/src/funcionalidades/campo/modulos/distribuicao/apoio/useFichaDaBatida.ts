import type { FichaDaBatidaDoCampo } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDoCampo } from '../../../dados/ProvedorDoCampo.tsx';
import { baixarPdf } from './baixarPdf.ts';

export function useFichaDaBatida() {
  const { baixarFichaDaBatida } = useCasosDoCampo();
  const [estado, setEstado] = useState<'parada' | 'baixando' | 'falhou'>('parada');
  const gerar = async (ficha: FichaDaBatidaDoCampo) => {
    setEstado('baixando');
    const gerada = await baixarFichaDaBatida(ficha);
    if (!gerada.ok) {
      setEstado('falhou');
      return;
    }
    baixarPdf(gerada.valor.nome, gerada.valor.pdfEmBase64);
    setEstado('parada');
  };
  return { estado, gerar };
}
