import { useCallback, useRef, useState } from 'react';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useGuardarFoto, useGuardarFotoAntes } from '../dados/fotosNaoGuardadas.tsx';
import {
  procurarLocalizacao,
  SEM_LOCALIZACAO,
  type BuscaDaLocalizacao,
  type LocalizacaoDaFoto,
} from './localizacaoDoAparelho.ts';

export type FotoEscolhida = { readonly jpegBase64: string; readonly local: LocalizacaoDaFoto | null };

export type GuardaDaFoto = {
  readonly escolhida: FotoEscolhida | null;
  readonly mudar: (escolhida: FotoEscolhida | null) => void;
  readonly completar: (jpegBase64: string, local: LocalizacaoDaFoto) => void;
};

export type FotoDoLancamento = {
  readonly foto: string | null;
  readonly escolher: (foto: string | null) => void;
  readonly anexarAoEvento: (eventoId: string) => Promise<void>;
  readonly guardarPara: (eventoId: string) => Promise<boolean>;
  readonly avisarQueNaoFicou: (eventoId: string, aoGuardar: () => void) => void;
};

function useFotoSoNaTela(): GuardaDaFoto {
  const [escolhida, mudar] = useState<FotoEscolhida | null>(null);
  return { escolhida, mudar, completar: () => undefined };
}

function buscaTerminada(local: LocalizacaoDaFoto): BuscaDaLocalizacao {
  return { conhecida: () => local, chegada: Promise.resolve(local) };
}

export function useFotoDoLancamento(rascunho?: GuardaDaFoto): FotoDoLancamento {
  const guardarFoto = useGuardarFoto();
  const { gravar, avisar } = useGuardarFotoAntes();
  const { fazendaId } = useFazendaNoCampo();
  const naTela = useFotoSoNaTela();
  const { escolhida, mudar, completar } = rascunho ?? naTela;
  const foto = escolhida?.jpegBase64 ?? null;
  const busca = useRef<BuscaDaLocalizacao | null>(null);

  const escolher = (nova: string | null) => {
    busca.current = nova === null ? null : procurarLocalizacao();
    mudar(nova === null ? null : { jpegBase64: nova, local: null });
    if (nova === null) return;
    void busca.current?.chegada.then((local) => {
      completar(nova, local);
    });
  };

  const localizacao = useCallback(
    () => busca.current ?? buscaTerminada(escolhida?.local ?? SEM_LOCALIZACAO),
    [escolhida],
  );

  const anexarAoEvento = useCallback(
    async (eventoId: string) => {
      if (foto === null) return;
      const onde = localizacao();
      mudar(null);
      await guardarFoto({ fazendaId, eventoId, jpegBase64: foto }, onde);
    },
    [foto, fazendaId, guardarFoto, localizacao, mudar],
  );

  const tirada = (eventoId: string, jpegBase64: string) => ({
    foto: { fazendaId, eventoId, jpegBase64 },
    localizacao: localizacao(),
  });
  const guardarPara = (eventoId: string) => (foto === null ? Promise.resolve(false) : gravar(tirada(eventoId, foto)));
  const avisarQueNaoFicou = (eventoId: string, aoGuardar: () => void) => {
    if (foto !== null) avisar({ ...tirada(eventoId, foto), aoGuardar });
  };

  return { foto, escolher, anexarAoEvento, guardarPara, avisarQueNaoFicou };
}
