import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';

export function useGravacaoDoGiro(fazendaId: string, aoAtualizar: () => void) {
  const { salvarGiroDeConfinamento } = useCasosDeUso();
  const [salvando, setSalvando] = useState<'sim' | 'nao'>('nao');
  const [erro, setErro] = useState<string | null>(null);
  const salvar = async (giro: Readonly<Record<string, unknown>>) => {
    setErro(null);
    setSalvando('sim');
    const resultado = await salvarGiroDeConfinamento({ fazendaId, giro });
    setSalvando('nao');
    if (!resultado.ok) {
      setErro('Não foi possível gravar o giro. Confira os campos obrigatórios e tente de novo.');
      return false;
    }
    aoAtualizar();
    return true;
  };
  return {
    salvando,
    erro,
    salvar,
    limparErro: () => {
      setErro(null);
    },
  };
}
