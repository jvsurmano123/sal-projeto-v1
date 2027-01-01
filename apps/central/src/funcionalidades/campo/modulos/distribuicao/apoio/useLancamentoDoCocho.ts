import type { ParadaDaRota } from '@central/dominio';
import { useState } from 'react';
import { useCochoNoDia } from './useCochoNoDia.ts';
import { useSalvarLancamento } from './useSalvarLancamento.ts';

export function useLancamentoDoCocho(parada: ParadaDaRota, voltarPara: string) {
  const { situacao, salvar, limparErro } = useSalvarLancamento(voltarPara);
  const cocho = useCochoNoDia(parada, situacao);
  const bloqueado = cocho.avisoDoGuardado !== null;
  const [bloqueioVisto, setBloqueioVisto] = useState(bloqueado);
  if (bloqueado !== bloqueioVisto) {
    setBloqueioVisto(bloqueado);
    limparErro();
  }
  return { situacao, salvar, cocho };
}
