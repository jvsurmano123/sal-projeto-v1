import type { FalhaDeConexao } from '@central/aplicacao';
import {
  aplicarAjustesDaRotina,
  aplicarAjustesDosLimites,
  aplicarAjustesDosPrazos,
  falha,
  limitesDaRotinaDoPadrao,
  limitesDoPadraoDeAlertas,
  prazosDasEntregasDoPadrao,
  SEM_LIMITES_DA_ROTINA,
  sucesso,
  type LimitesDaRotina,
  type LimitesDosAlertas,
  type PrazosDasEntregas,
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

export type LimitesLidos = {
  readonly alertas: LimitesDosAlertas | null;
  readonly rotina: LimitesDaRotina;
  readonly prazos: PrazosDasEntregas | null;
};

const SEM_LIMITES: LimitesLidos = { alertas: null, rotina: SEM_LIMITES_DA_ROTINA, prazos: null };

export async function lerLimites(
  cliente: ClienteDoServidor,
  fazendaId: string,
): Promise<Resultado<LimitesLidos, FalhaDeConexao>> {
  const versao = await cliente.from('padrao_versao_vigente').select('id').eq('tipo', 'alertas').maybeSingle();
  if (versao.error !== null) return falha(falhaDoSupabase(versao.status));
  if (versao.data === null) return sucesso(SEM_LIMITES);
  const [documento, ajustes] = await Promise.all([
    cliente.from('padrao_documento').select('conteudo').eq('padrao_versao_id', versao.data.id).maybeSingle(),
    lerAjustes(cliente, fazendaId),
  ]);
  if (documento.error !== null) return falha(falhaDoSupabase(documento.status));
  if (!ajustes.ok) return ajustes;
  const conteudo = documento.data?.conteudo;
  const base = limitesDoPadraoDeAlertas(conteudo);
  return sucesso({
    alertas: base === null ? null : aplicarAjustesDosLimites(base, ajustes.valor),
    rotina: aplicarAjustesDaRotina(limitesDaRotinaDoPadrao(conteudo), ajustes.valor),
    prazos: aplicarAjustesDosPrazos(prazosDasEntregasDoPadrao(conteudo), ajustes.valor),
  });
}
