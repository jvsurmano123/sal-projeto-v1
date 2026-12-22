import type { FatoDoCampo } from '@central/dominio';
import { useCallback, useState } from 'react';
import { SEM_ESPACO_NO_APARELHO } from '../../../componentes/motivosDaRecusa.ts';
import { useFazendaNoCampo } from '../../../dados/fazendaNoCampo.tsx';
import { mensagemDoErro } from './mensagemDoErro.ts';

export type EstadoDoLancamento =
  | { readonly tipo: 'parado' }
  | { readonly tipo: 'salvando' }
  | { readonly tipo: 'salvo' }
  | { readonly tipo: 'erro'; readonly mensagem: string };

const PARADO: EstadoDoLancamento = { tipo: 'parado' };

export function useLancar() {
  const { lancar } = useFazendaNoCampo();
  const [estado, setEstado] = useState<EstadoDoLancamento>(PARADO);

  const enviar = useCallback(
    async (fato: FatoDoCampo, idReservado?: string): Promise<string | null> => {
      setEstado({ tipo: 'salvando' });
      const resultado = await lancar(fato, idReservado).catch(() => null);
      if (resultado === null) {
        setEstado({ tipo: 'erro', mensagem: SEM_ESPACO_NO_APARELHO });
        return null;
      }
      if (resultado.ok) {
        setEstado({ tipo: 'salvo' });
        return resultado.valor.id;
      }
      setEstado({ tipo: 'erro', mensagem: mensagemDoErro(resultado.erro) });
      return null;
    },
    [lancar],
  );

  const reiniciar = useCallback(() => {
    setEstado(PARADO);
  }, []);

  return { estado, enviar, reiniciar };
}
