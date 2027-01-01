import { useState } from 'react';
import { useFazendaNoCampo } from './fazendaNoCampo.tsx';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';

export function useTentarDeNovo() {
  const { perfil, fazendaId } = useFazendaNoCampo();
  const { tentarDeNovoNoCampo } = useCasosDoCampo();
  const [aConfirmar, setAConfirmar] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);
  const enviar = async (id: string, confirmacao: { readonly segundaDistribuicao?: 'confirmada' }) => {
    setFalhou(false);
    setAConfirmar(null);
    const comando = { fazendaId, id, autorId: perfil.usuarioId, ...confirmacao };
    const resultado = await tentarDeNovoNoCampo(comando).catch(() => null);
    if (resultado === null) setFalhou(true);
    else if (!resultado.ok && resultado.erro.codigo === 'cocho_ja_lancado_no_aparelho') setAConfirmar(id);
  };
  return {
    aConfirmar,
    falhou,
    tentar: (id: string) => void enviar(id, {}),
    confirmar: (id: string) => void enviar(id, { segundaDistribuicao: 'confirmada' }),
    cancelar: () => {
      setAConfirmar(null);
    },
  };
}

export type TentativaDeEnvio = ReturnType<typeof useTentarDeNovo>;
