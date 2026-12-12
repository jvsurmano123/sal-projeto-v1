import type { AvisoNoAparelho } from '../../funcionalidades/acesso/portas.ts';
import type { ClienteSupabase } from '../supabase/clienteSupabase.ts';
import { criarServidorDoPushSupabase } from '../supabase/pushSupabase.ts';
import { criarAvisoNoAparelho, type PendenciasDoPush } from './avisoNoAparelho.ts';
import { criarNavegadorDoPush, type JanelaDoPush } from './navegadorDoPush.ts';

export const CHAVE_DAS_PENDENCIAS_DO_PUSH = 'central:push:apagar-no-servidor';

function lerTexto(armazenamento: Storage): string | null {
  try {
    return armazenamento.getItem(CHAVE_DAS_PENDENCIAS_DO_PUSH);
  } catch {
    return null;
  }
}

export function criarPendenciasDoPush(armazenamento: Storage): PendenciasDoPush {
  return {
    ler: () => {
      const texto = lerTexto(armazenamento);
      if (texto === null) return [];
      try {
        const lido: unknown = JSON.parse(texto);
        return Array.isArray(lido) ? lido.filter((item): item is string => typeof item === 'string') : [];
      } catch {
        return [];
      }
    },
    guardar: (endpoints) => {
      try {
        if (endpoints.length === 0) armazenamento.removeItem(CHAVE_DAS_PENDENCIAS_DO_PUSH);
        else armazenamento.setItem(CHAVE_DAS_PENDENCIAS_DO_PUSH, JSON.stringify(endpoints));
      } catch {
        return;
      }
    },
  };
}

export function criarAvisoNoAparelhoDoNavegador(
  janela: JanelaDoPush,
  cliente: ClienteSupabase,
  chavePublica: string | undefined,
): AvisoNoAparelho {
  return criarAvisoNoAparelho({
    navegador: criarNavegadorDoPush(janela),
    servidor: criarServidorDoPushSupabase(cliente),
    pendencias: criarPendenciasDoPush(janela.localStorage),
    chavePublica,
  });
}

export type SessaoObservada = {
  onAuthStateChange(aoMudar: (evento: string) => void): {
    readonly data: { readonly subscription: { readonly unsubscribe: () => void } };
  };
};

export function vigiarASessaoDoPush(sessao: SessaoObservada, aviso: AvisoNoAparelho): () => void {
  const { data } = sessao.onAuthStateChange((evento) => {
    if (evento === 'SIGNED_OUT') void aviso.esquecerAoSair();
    if (evento === 'SIGNED_IN' || evento === 'INITIAL_SESSION') void aviso.retomarPendencias();
  });
  return () => {
    data.subscription.unsubscribe();
  };
}
