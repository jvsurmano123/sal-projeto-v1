import type { FotoPendente } from '@central/aplicacao';
import { useEffect, useState } from 'react';
import { useFazendaNoCampo } from './fazendaNoCampo.tsx';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';

const SEM_FOTOS: ReadonlyArray<FotoPendente> = [];

export function useFotosPendentes(): ReadonlyArray<FotoPendente> {
  const { lerFotosPendentes, observarFotos } = useCasosDoCampo();
  const { fazendaId } = useFazendaNoCampo();
  const [fotos, setFotos] = useState<ReadonlyArray<FotoPendente>>(SEM_FOTOS);

  useEffect(() => {
    let ativo = true;
    const atualizar = () => {
      void lerFotosPendentes(fazendaId).then((novas) => {
        if (ativo) setFotos(novas);
      });
    };
    const parar = observarFotos(atualizar);
    atualizar();
    return () => {
      ativo = false;
      parar();
    };
  }, [lerFotosPendentes, fazendaId, observarFotos]);

  return fotos;
}
