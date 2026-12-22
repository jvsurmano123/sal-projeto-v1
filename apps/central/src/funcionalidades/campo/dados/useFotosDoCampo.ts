import type { FotoNoAparelho } from '@central/aplicacao';
import { useEffect, useMemo, useState } from 'react';
import { useFazendaNoCampo } from './fazendaNoCampo.tsx';
import { useCasosDoCampo } from './ProvedorDoCampo.tsx';

const SEM_FOTOS: ReadonlyArray<FotoNoAparelho> = [];

export function useFotosDoCampo(): ReadonlyArray<FotoNoAparelho> {
  const { lerFotosDoCampo, observarFotos } = useCasosDoCampo();
  const { fazendaId, perfil, campo } = useFazendaNoCampo();
  const { usuarioId } = perfil;
  const { fila } = campo;
  const [fotos, setFotos] = useState<ReadonlyArray<FotoNoAparelho>>(SEM_FOTOS);

  useEffect(() => {
    let ativo = true;
    const atualizar = () => {
      lerFotosDoCampo({ fazendaId, usuarioId }).then(
        (novas) => {
          if (ativo) setFotos(novas);
        },
        () => undefined,
      );
    };
    const parar = observarFotos(atualizar);
    atualizar();
    return () => {
      ativo = false;
      parar();
    };
  }, [lerFotosDoCampo, fazendaId, usuarioId, fila, observarFotos]);

  return fotos;
}

export function useFotosAguardando(): ReadonlyArray<FotoNoAparelho> {
  const fotos = useFotosDoCampo();
  return useMemo(() => fotos.filter(({ caso }) => caso === 'aguardando'), [fotos]);
}
