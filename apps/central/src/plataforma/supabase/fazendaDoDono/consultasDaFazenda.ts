import type { FalhaDeConexao } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import type { LinhasDasEntregas, Nome } from './entregasDaFazenda.ts';

const FUSO_PADRAO = 'America/Cuiaba';

type Resposta<T> =
  | { readonly data: T; readonly error: null; readonly status: number }
  | { readonly data: null; readonly error: { readonly message: string }; readonly status: number };

export type Lido<T> = Resultado<T, FalhaDeConexao>;

export function linhasDa<T>(resposta: Resposta<T>): Lido<T> {
  if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
  return sucesso(resposta.data);
}

export async function lerFuso(cliente: ClienteSupabase, fazendaId: string): Promise<Lido<string>> {
  const resposta = await cliente.from('fazenda').select('fuso').eq('id', fazendaId).maybeSingle();
  const lida = linhasDa(resposta);
  return lida.ok ? sucesso(lida.valor?.fuso ?? FUSO_PADRAO) : lida;
}

export async function lerNomes(cliente: ClienteSupabase, fazendaId: string): Promise<Lido<ReadonlyArray<Nome>>> {
  const lida = linhasDa(await cliente.rpc('pessoas_da_fazenda', { p_fazenda_id: fazendaId }));
  return lida.ok ? sucesso(lida.valor.map(({ usuario_id, nome }) => ({ usuarioId: usuario_id, nome }))) : lida;
}

export async function quemSou(cliente: ClienteSupabase): Promise<string | null> {
  const sessao = await cliente.auth.getSession();
  return sessao.data.session?.user.id ?? null;
}

async function lerLeituras(cliente: ClienteSupabase, fazendaId: string) {
  const eu = await quemSou(cliente);
  return cliente
    .from('entrega_leitura')
    .select('entrega_id, lida_em')
    .eq('fazenda_id', fazendaId)
    .eq('usuario_id', eu ?? '');
}

export async function lerLinhasDasEntregas(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Lido<LinhasDasEntregas>> {
  const [fuso, nomes, entregas, versoes, documentos, leituras] = await Promise.all([
    lerFuso(cliente, fazendaId),
    lerNomes(cliente, fazendaId),
    cliente
      .from('entrega')
      .select('id, documento_versao_id, arquivo_caminho, entregue_por, entregue_em, comentario_consultor')
      .eq('fazenda_id', fazendaId),
    cliente.from('documento_versao').select('id, documento_id, numero, resumo_impacto').eq('fazenda_id', fazendaId),
    cliente.from('documento').select('id, tipo, ano, versao_publicada_id').eq('fazenda_id', fazendaId),
    lerLeituras(cliente, fazendaId),
  ]);
  if (!fuso.ok) return fuso;
  if (!nomes.ok) return nomes;
  const e = linhasDa(entregas);
  if (!e.ok) return e;
  const v = linhasDa(versoes);
  if (!v.ok) return v;
  const d = linhasDa(documentos);
  if (!d.ok) return d;
  const l = linhasDa(leituras);
  if (!l.ok) return l;
  return sucesso({
    fuso: fuso.valor,
    nomes: nomes.valor,
    entregas: e.valor,
    versoes: v.valor,
    documentos: d.valor,
    leituras: l.valor,
  });
}
