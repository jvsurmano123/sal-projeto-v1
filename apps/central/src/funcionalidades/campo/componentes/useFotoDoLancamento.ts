import { useCallback, useRef, useState } from 'react';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useGuardarFoto } from '../dados/fotosNaoGuardadas.tsx';
import { procurarLocalizacao, type BuscaDaLocalizacao } from './localizacaoDoAparelho.ts';

export type FotoDoLancamento = {
  readonly foto: string | null;
  readonly escolher: (foto: string | null) => void;
  readonly anexarAoEvento: (eventoId: string) => Promise<void>;
};

export function useFotoDoLancamento(): FotoDoLancamento {
  const guardarFoto = useGuardarFoto();
  const { fazendaId } = useFazendaNoCampo();
  const [foto, setFoto] = useState<string | null>(null);
  const busca = useRef<BuscaDaLocalizacao | null>(null);

  const escolher = useCallback((nova: string | null) => {
    busca.current = nova === null ? null : procurarLocalizacao();
    setFoto(nova);
  }, []);

  const anexarAoEvento = useCallback(
    async (eventoId: string) => {
      if (foto === null) return;
      setFoto(null);
      await guardarFoto({ fazendaId, eventoId, jpegBase64: foto }, busca.current ?? procurarLocalizacao());
    },
    [foto, fazendaId, guardarFoto],
  );

  return { foto, escolher, anexarAoEvento };
}
