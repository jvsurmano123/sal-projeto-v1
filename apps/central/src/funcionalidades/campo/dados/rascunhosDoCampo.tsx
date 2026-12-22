import { createContext, use, useCallback, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { z } from 'zod';
import type { GuardaDaFoto } from '../componentes/useFotoDoLancamento.ts';
import { useFazendaNoCampo } from './fazendaNoCampo.tsx';
import { criarGuardaDeRascunhos, type GuardaDeRascunhos } from './guardaDeRascunhos.ts';

const Contexto = createContext<GuardaDeRascunhos | null>(null);

const coordenada = z.number().nullable();
const fotoEscolhida = z.object({
  jpegBase64: z.string().min(1),
  local: z.object({ latitude: coordenada, longitude: coordenada, precisaoM: coordenada }).nullable(),
});

function lerRascunho<T>(texto: string | null, esquema: z.ZodType<T>): T | null {
  if (texto === null) return null;
  try {
    const lido = esquema.safeParse(JSON.parse(texto));
    return lido.success ? lido.data : null;
  } catch {
    return null;
  }
}

export function ProvedorDosRascunhos({ children }: { readonly children: ReactNode }) {
  const { usuarioId } = useFazendaNoCampo().perfil;
  const guarda = useMemo(() => criarGuardaDeRascunhos(usuarioId), [usuarioId]);
  useEffect(() => {
    const avisarAntesDePerder = (evento: BeforeUnloadEvent) => {
      if (guarda.soNaMemoria().length > 0) evento.preventDefault();
    };
    window.addEventListener('beforeunload', avisarAntesDePerder);
    return () => {
      window.removeEventListener('beforeunload', avisarAntesDePerder);
    };
  }, [guarda]);
  return <Contexto value={guarda}>{children}</Contexto>;
}

export function useGuardaDeRascunhos(): GuardaDeRascunhos {
  const guarda = use(Contexto);
  if (guarda === null) throw new Error('O rascunho precisa estar dentro do ProvedorDosRascunhos.');
  return guarda;
}

export function useChavesDosRascunhos(): ReadonlyArray<string> {
  const guarda = useGuardaDeRascunhos();
  const edicao = useSyncExternalStore(guarda.assinar, guarda.edicao);
  return useMemo(() => (edicao < 0 ? [] : guarda.chaves()), [guarda, edicao]);
}

export function useSoNaMemoria(inicio: string): boolean {
  const guarda = useGuardaDeRascunhos();
  return useSyncExternalStore(guarda.assinar, () => guarda.soNaMemoria().some((chave) => chave.startsWith(inicio)));
}

export type Rascunho<T> = { readonly valor: T | null; readonly mudar: (valor: T | null) => void };

export function useRascunho<T>(chave: string, esquema: z.ZodType<T>): Rascunho<T> {
  const guarda = useGuardaDeRascunhos();
  const texto = useSyncExternalStore(guarda.assinar, () => guarda.ler(chave));
  const valor = useMemo(() => lerRascunho(texto, esquema), [texto, esquema]);
  const mudar = useCallback(
    (novo: T | null) => {
      guarda.escrever(chave, novo === null ? null : JSON.stringify(novo));
    },
    [guarda, chave],
  );
  return { valor, mudar };
}

export function useFotoEmRascunho(chave: string): GuardaDaFoto {
  const guarda = useGuardaDeRascunhos();
  const { valor, mudar } = useRascunho(chave, fotoEscolhida);
  return {
    escolhida: valor,
    mudar,
    completar: (jpegBase64, local) => {
      if (lerRascunho(guarda.ler(chave), fotoEscolhida)?.jpegBase64 === jpegBase64) mudar({ jpegBase64, local });
    },
  };
}
