import type { LancadoNoAparelho } from '@central/aplicacao';
import type { FatoDoCampo } from '@central/dominio';
import { useCallback, useState } from 'react';
import { SEM_ESPACO_NO_APARELHO } from '../../componentes/motivosDaRecusa.ts';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { mensagemDoErro } from './apoioDoRebanho.ts';

export type EstadoDoLancamento = {
  readonly carregando: boolean;
  readonly erro: string | null;
  readonly salvo: LancadoNoAparelho | null;
};

const INICIAL: EstadoDoLancamento = { carregando: false, erro: null, salvo: null };

export function useLancarNoRebanho() {
  const { lancar } = useFazendaNoCampo();
  const [estado, setEstado] = useState<EstadoDoLancamento>(INICIAL);
  const enviar = useCallback(
    async (fato: FatoDoCampo): Promise<LancadoNoAparelho | null> => {
      setEstado({ carregando: true, erro: null, salvo: null });
      const resultado = await lancar(fato).catch(() => null);
      if (resultado === null) {
        setEstado({ carregando: false, erro: SEM_ESPACO_NO_APARELHO, salvo: null });
        return null;
      }
      if (resultado.ok) {
        setEstado({ carregando: false, erro: null, salvo: resultado.valor });
        return resultado.valor;
      }
      setEstado({ carregando: false, erro: mensagemDoErro(resultado.erro), salvo: null });
      return null;
    },
    [lancar],
  );
  const limpar = useCallback(() => {
    setEstado(INICIAL);
  }, []);
  return { ...estado, enviar, limpar };
}

export type LancamentoDoRebanho = ReturnType<typeof useLancarNoRebanho>;
