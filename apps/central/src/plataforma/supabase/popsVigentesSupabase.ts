import { esquemaDoConteudoDoPadraoDocumental } from '@central/contratos';
import { falha, sucesso, type ProcedimentoOperacional, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';

export type PopsVigentes = { readonly versao: number; readonly pops: ReadonlyArray<ProcedimentoOperacional> };

export type FalhaDosPops = { readonly codigo: 'falha_no_servidor' | 'conteudo_invalido' };

export async function lerPopsVigentes(
  cliente: ClienteSupabase,
): Promise<Resultado<PopsVigentes | null, FalhaDosPops>> {
  const { data: versao, error: erroDaVersao } = await cliente
    .from('padrao_versao_vigente')
    .select('id, numero')
    .eq('tipo', 'pops')
    .maybeSingle();
  if (erroDaVersao !== null) return falha({ codigo: 'falha_no_servidor' });
  if (versao === null) return sucesso(null);
  const { data: documento, error: erroDoDocumento } = await cliente
    .from('padrao_documento')
    .select('conteudo')
    .eq('padrao_versao_id', versao.id)
    .maybeSingle();
  if (erroDoDocumento !== null) return falha({ codigo: 'falha_no_servidor' });
  if (documento === null) return sucesso(null);
  const lido = esquemaDoConteudoDoPadraoDocumental.safeParse(documento.conteudo);
  if (!lido.success || lido.data.tipo !== 'pops') return falha({ codigo: 'conteudo_invalido' });
  return sucesso({ versao: versao.numero, pops: lido.data.pops });
}
