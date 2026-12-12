import type { EnvioDaGestao } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { useState } from 'react';

export const SUGESTAO_JA_DECIDIDA = 'sugestao_ja_decidida';

export function ehSugestaoJaDecidida(resultado: Awaited<EnvioDaGestao>): boolean {
  return !resultado.ok && resultado.erro.codigo === 'recusado' && resultado.erro.motivo === SUGESTAO_JA_DECIDIDA;
}

export function useSugestaoJaDecidida() {
  const [jaDecidida, setJaDecidida] = useState(false);
  const comJaDecidida =
    <P>(canal: (pedido: P) => EnvioDaGestao) =>
    async (pedido: P): EnvioDaGestao => {
      setJaDecidida(false);
      const resultado = await canal(pedido);
      if (!ehSugestaoJaDecidida(resultado)) return resultado;
      setJaDecidida(true);
      return sucesso(null);
    };
  return { jaDecidida, comJaDecidida };
}
