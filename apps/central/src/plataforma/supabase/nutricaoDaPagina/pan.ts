import type { FalhaDeConexao, RepositorioDoPan } from '@central/aplicacao';
import { sucesso, type DocumentoDoPan, type Resultado, type VersaoDoPan } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { criarRepositorioDoPanSupabase } from '../nucleo/repositorioDoPan.ts';

export type PanPublicado = { readonly ano: number; readonly documento: DocumentoDoPan; readonly versao: VersaoDoPan };

export async function lerPanPublicadoDoAno(
  cliente: ClienteSupabase,
  fazendaId: string,
  ano: number,
): Promise<Resultado<PanPublicado | null, FalhaDeConexao>> {
  const repositorio: RepositorioDoPan = criarRepositorioDoPanSupabase(cliente);
  const lido = await repositorio.ler(fazendaId, ano);
  if (!lido.ok) return lido;
  const versao = lido.valor?.versoes.at(-1);
  return sucesso(
    lido.valor !== null && versao !== undefined ? { ano, documento: lido.valor, versao: versao.conteudo } : null,
  );
}

export async function lerUltimoPanPublicado(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<PanPublicado | null, FalhaDeConexao>> {
  const repositorio: RepositorioDoPan = criarRepositorioDoPanSupabase(cliente);
  const anos = await repositorio.lerAnosComPan(fazendaId);
  if (!anos.ok) return anos;
  for (const ano of [...anos.valor].sort((a, b) => b - a)) {
    const lido = await repositorio.ler(fazendaId, ano);
    if (!lido.ok) return lido;
    const versao = lido.valor?.versoes.at(-1);
    if (lido.valor !== null && versao !== undefined) {
      return { ok: true, valor: { ano, documento: lido.valor, versao: versao.conteudo } };
    }
  }
  return { ok: true, valor: null };
}
