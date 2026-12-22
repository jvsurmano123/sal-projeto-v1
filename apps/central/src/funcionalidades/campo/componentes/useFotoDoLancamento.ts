import { useCallback, useRef, useState } from 'react';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useGuardarFoto, useGuardarFotoAntes } from '../dados/fotosNaoGuardadas.tsx';
import { procurarLocalizacao, type BuscaDaLocalizacao } from './localizacaoDoAparelho.ts';

export type FotoDoLancamento = {
  readonly foto: string | null;
  readonly escolher: (foto: string | null) => void;
  readonly anexarAoEvento: (eventoId: string) => Promise<void>;
  readonly guardarPara: (eventoId: string) => Promise<boolean>;
  readonly avisarQueNaoFicou: (eventoId: string, aoGuardar: () => void) => void;
};

export function useFotoDoLancamento(): FotoDoLancamento {
  const guardarFoto = useGuardarFoto();
  const { gravar, avisar } = useGuardarFotoAntes();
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

  const tirada = (eventoId: string, jpegBase64: string) => ({
    foto: { fazendaId, eventoId, jpegBase64 },
    localizacao: busca.current ?? procurarLocalizacao(),
  });
  const guardarPara = (eventoId: string) => (foto === null ? Promise.resolve(false) : gravar(tirada(eventoId, foto)));
  const avisarQueNaoFicou = (eventoId: string, aoGuardar: () => void) => {
    if (foto !== null) avisar({ ...tirada(eventoId, foto), aoGuardar });
  };

  return { foto, escolher, anexarAoEvento, guardarPara, avisarQueNaoFicou };
}
