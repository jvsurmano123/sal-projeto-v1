import { useCallback, useState } from 'react';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { localizacaoAtual } from './localizacaoDoAparelho.ts';

export type FotoDoLancamento = {
  readonly foto: string | null;
  readonly escolher: (foto: string | null) => void;
  readonly anexarAoEvento: (eventoId: string) => Promise<void>;
};

export function useFotoDoLancamento(): FotoDoLancamento {
  const { guardarFotoNoCampo } = useCasosDoCampo();
  const { fazendaId } = useFazendaNoCampo();
  const [foto, setFoto] = useState<string | null>(null);

  const escolher = useCallback((nova: string | null) => {
    setFoto(nova);
  }, []);

  const anexarAoEvento = useCallback(
    async (eventoId: string) => {
      if (foto === null) return;
      const { latitude, longitude, precisaoM } = await localizacaoAtual();
      const gravou = await guardarFotoNoCampo({
        fazendaId,
        eventoId,
        jpegBase64: foto,
        latitude,
        longitude,
        precisaoM,
      })
        .then(() => true)
        .catch(() => false);
      if (gravou) setFoto(null);
    },
    [foto, fazendaId, guardarFotoNoCampo],
  );

  return { foto, escolher, anexarAoEvento };
}
