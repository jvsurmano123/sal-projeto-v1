import type { FalhaDeConexao, RepositorioDoPan } from '@central/aplicacao';
import {
  criarDiaDaFazenda,
  sucesso,
  versaoVigenteNoDia,
  type DiaDaFazenda,
  type DocumentoDoPan,
  type Resultado,
  type VersaoDoPan,
} from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { criarRepositorioDoPanSupabase } from '../nucleo/repositorioDoPan.ts';

export type PanPublicado = { readonly ano: number; readonly documento: DocumentoDoPan; readonly versao: VersaoDoPan };

export async function lerPanVigenteNoDia(pedido: {
  readonly cliente: ClienteSupabase;
  readonly fazendaId: string;
  readonly ano: number;
  readonly dia: DiaDaFazenda;
}): Promise<Resultado<PanPublicado | null, FalhaDeConexao>> {
  const repositorio: RepositorioDoPan = criarRepositorioDoPanSupabase(pedido.cliente);
  const lido = await repositorio.ler(pedido.fazendaId, pedido.ano);
  if (!lido.ok) return lido;
  if (lido.valor === null) return sucesso(null);
  const versao = versaoVigenteNoDia(lido.valor, pedido.dia);
  return sucesso(versao === undefined ? null : { ano: pedido.ano, documento: lido.valor, versao: versao.conteudo });
}

export function diaDoTexto(texto: string): DiaDaFazenda | null {
  const criado = criarDiaDaFazenda(texto);
  return criado.ok ? criado.valor : null;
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
