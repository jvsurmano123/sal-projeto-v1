import type { ClienteSupabase } from './clienteSupabase.ts';

const PESO_PADRAO_DO_SACO_KG = 30;

export async function lerPesoDoSacoKg(cliente: ClienteSupabase, fazendaId: string): Promise<number> {
  const resposta = await cliente
    .from('configuracao_da_fazenda')
    .select('peso_do_saco_kg, versao')
    .eq('fazenda_id', fazendaId)
    .order('versao', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (resposta.error !== null || resposta.data === null) return PESO_PADRAO_DO_SACO_KG;
  return resposta.data.peso_do_saco_kg ?? PESO_PADRAO_DO_SACO_KG;
}
