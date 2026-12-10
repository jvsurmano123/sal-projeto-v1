import type { FalhaDeConexao } from '@central/aplicacao';
import {
  aplicarAjustesDosLimites,
  falha,
  limitesDoPadraoDeAlertas,
  sucesso,
  type LimitesDosAlertas,
  type Resultado,
} from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

async function lerAjustes(
  cliente: ClienteDoServidor,
  fazendaId: string,
): Promise<Resultado<Readonly<Record<string, number>>, FalhaDeConexao>> {
  const { data, error, status } = await cliente
    .from('padrao_ajuste_fazenda')
    .select('chave, valor')
    .eq('fazenda_id', fazendaId)
    .eq('padrao_tipo', 'alertas')
    .eq('ativo', true);
  if (error !== null) return falha(falhaDoSupabase(status));
  const valores: Record<string, number> = {};
  for (const ajuste of data) valores[ajuste.chave] = ajuste.valor;
  return sucesso(valores);
}

export async function lerLimites(
  cliente: ClienteDoServidor,
  fazendaId: string,
): Promise<Resultado<LimitesDosAlertas | null, FalhaDeConexao>> {
  const versao = await cliente
    .from('padrao_versao')
    .select('id')
    .eq('tipo', 'alertas')
    .eq('estado', 'publicada')
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (versao.error !== null) return falha(falhaDoSupabase(versao.status));
  if (versao.data === null) return sucesso(null);
  const [documento, ajustes] = await Promise.all([
    cliente.from('padrao_documento').select('conteudo').eq('padrao_versao_id', versao.data.id).maybeSingle(),
    lerAjustes(cliente, fazendaId),
  ]);
  if (documento.error !== null) return falha(falhaDoSupabase(documento.status));
  if (!ajustes.ok) return ajustes;
  const base = limitesDoPadraoDeAlertas(documento.data?.conteudo);
  return sucesso(base === null ? null : aplicarAjustesDosLimites(base, ajustes.valor));
}
