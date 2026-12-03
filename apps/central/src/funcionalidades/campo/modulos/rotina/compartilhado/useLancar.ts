import type { ErroDeLancarNoCampo } from '@central/aplicacao';
import type { FatoDoCampo } from '@central/dominio';
import { useCallback, useState } from 'react';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { mensagemDoErro } from './mensagemDoErro.ts';

export type EstadoDoLancamento =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'salvando' }
  | { readonly tipo: 'salvo' }
  | { readonly tipo: 'erro'; readonly erro: ErroDeLancarNoCampo; readonly mensagem: string };

const PARADO: EstadoDoLancamento = { tipo: 'parado' };

export function useLancar() {
  const { lancar } = useFazendaNoCampo();
  const [estado, setEstado] = useState<EstadoDoLancamento>(PARADO);

  const enviar = useCallback(
    async (fato: FatoDoCampo): Promise<string | null> => {
      setEstado({ tipo: 'salvando' });
      const resultado = await lancar(fato);
      if (resultado.ok) {
        setEstado({ tipo: 'salvo' });
        return resultado.valor.id;
      }
      setEstado({ tipo: 'erro', erro: resultado.erro, mensagem: mensagemDoErro(resultado.erro) });
      return null;
    },
    [lancar],
  );

  const reiniciar = useCallback(() => {
    setEstado(PARADO);
  }, []);

  return { estado, enviar, reiniciar };
}
