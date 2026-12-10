import type { FichaDoPasto } from '@central/aplicacao';
import { useCallback, useEffect, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';

export function useFichaDoPasto(fazendaId: string, pastoId: string) {
  const casos = useCasosDeUso();
  const [ficha, setFicha] = useState<FichaDoPasto | undefined>(undefined);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    void casos.lerUsuarioNaFazenda(fazendaId).then(async (usuario) => {
      if (!usuario.ok) return;
      const lida = await casos.consultarFichaDoPasto({ usuario: usuario.valor, fazendaId, pastoId });
      if (lida.ok) setFicha(lida.valor);
    });
  }, [casos, fazendaId, pastoId, tentativa]);

  const recarregar = useCallback(() => {
    setTentativa((anterior) => anterior + 1);
  }, []);

  return { ficha, recarregar };
}
