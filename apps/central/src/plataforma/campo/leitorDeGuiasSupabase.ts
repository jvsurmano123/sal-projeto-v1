import type { GuiaDoCampo, LeitorDeGuias } from '@central/aplicacao';
import type { ClienteSupabase } from '../supabase/clienteSupabase.ts';
import { lerPopsVigentes } from '../supabase/popsVigentesSupabase.ts';

export function criarLeitorDeGuiasSupabase(cliente: ClienteSupabase): LeitorDeGuias {
  return {
    lerGuias: async (): Promise<ReadonlyArray<GuiaDoCampo>> => {
      const lidos = await lerPopsVigentes(cliente);
      if (!lidos.ok || lidos.valor === null) return [];
      const { versao, pops } = lidos.valor;
      return pops.map((pop) => ({
        id: `pop:${pop.codigo}`,
        titulo: pop.titulo,
        referencia: `${pop.codigo} · versão ${String(versao)} · Máxima`,
        blocos: pop.blocos,
        exemplo: false,
      }));
    },
  };
}
