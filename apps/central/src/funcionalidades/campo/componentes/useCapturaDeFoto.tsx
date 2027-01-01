import { useRef, useState, type ReactElement } from 'react';
import { comprimirParaJpeg } from './fotoDoCelular.ts';

export type CapturaDaCamera = {
  readonly abrirCamera: () => void;
  readonly entrada: ReactElement;
  readonly erro: string | null;
};

export function useCapturaDeFoto(aoTirar: (jpegBase64: string) => void): CapturaDaCamera {
  const entrada = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const escolher = async (arquivo: File | undefined) => {
    if (arquivo === undefined) return;
    const comprimida = await comprimirParaJpeg(arquivo).catch(() => null);
    if (comprimida === null) {
      setErro('Não foi possível preparar a foto. Tente de novo.');
      return;
    }
    setErro(null);
    aoTirar(comprimida);
  };
  return {
    erro,
    abrirCamera: () => entrada.current?.click(),
    entrada: (
      <input
        ref={entrada}
        type="file"
        accept="image/jpeg"
        capture="environment"
        className="hidden"
        onChange={(evento) => {
          const alvo = evento.currentTarget;
          const arquivo = alvo.files?.[0];
          alvo.value = '';
          void escolher(arquivo);
        }}
      />
    ),
  };
}
