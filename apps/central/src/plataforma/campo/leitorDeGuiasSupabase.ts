import type { GuiaDoCampo, LeitorDeGuias } from '@central/aplicacao';
import { esquemaDoConteudoDoPadraoDocumental } from '@central/contratos';
import type { ClienteSupabase } from '../supabase/clienteSupabase.ts';

export function criarLeitorDeGuiasSupabase(cliente: ClienteSupabase): LeitorDeGuias {
  return {
    lerGuias: async (): Promise<ReadonlyArray<GuiaDoCampo>> => {
      const { data: versao, error: erroDaVersao } = await cliente
        .from('padrao_versao')
        .select('id, numero')
        .eq('tipo', 'pops')
        .eq('estado', 'publicada')
        .order('numero', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (erroDaVersao !== null || versao === null) return [];
      const { data: documento, error: erroDoDocumento } = await cliente
        .from('padrao_documento')
        .select('conteudo')
        .eq('padrao_versao_id', versao.id)
        .maybeSingle();
      if (erroDoDocumento !== null || documento === null) return [];
      const lido = esquemaDoConteudoDoPadraoDocumental.safeParse(documento.conteudo);
      if (!lido.success || lido.data.tipo !== 'pops') return [];
      return lido.data.pops.map((pop) => ({
        id: `pop:${pop.codigo}`,
        titulo: pop.titulo,
        referencia: `${pop.codigo} · versão ${String(versao.numero)} · Máxima`,
        blocos: pop.blocos,
        exemplo: false,
      }));
    },
  };
}
