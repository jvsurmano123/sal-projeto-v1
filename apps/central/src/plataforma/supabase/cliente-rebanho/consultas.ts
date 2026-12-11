import type { FalhaDeConexao, Leitura } from '@central/aplicacao';
import { sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import {
  COLUNAS_DO_EVENTO,
  COLUNAS_DO_LOTE_DA_PAGINA,
  type LinhaDaCategoriaAnimal,
  type LinhaDoEventoDaPagina,
  type LinhaDoLoteDaPagina,
  type LinhaDoLoteParaCadastro,
  type LinhaDoPastoDaPagina,
  type LinhaDoSuplementoDoRebanho,
} from './linhas.ts';
import { falhaDaConsulta, lerResposta } from '../respostaDaLeitura.ts';

export type LinhaDeNome = { readonly id: string; readonly nome: string };
export type LinhaDeCausa = { readonly id: string; readonly nome: string; readonly exige_descricao: boolean };

export async function lerLotes(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<ReadonlyArray<LinhaDoLoteDaPagina>> {
  const resposta = await cliente
    .from('lote')
    .select(COLUNAS_DO_LOTE_DA_PAGINA)
    .eq('fazenda_id', fazendaId)
    .eq('lote_cocho.ativo', true)
    .order('codigo');
  return lerResposta(resposta, (linhas) => sucesso(linhas));
}

export async function lerLotesParaCadastro(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<ReadonlyArray<LinhaDoLoteParaCadastro>> {
  const resposta = await cliente
    .from('lote')
    .select('id, codigo, nome, local_tipo, local_id')
    .eq('fazenda_id', fazendaId)
    .order('codigo');
  return lerResposta(resposta, (linhas) => sucesso(linhas));
}

export async function lerLotesEncerrados(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<ReadonlyArray<LinhaDoLoteDaPagina>> {
  const resposta = await cliente
    .from('lote')
    .select(COLUNAS_DO_LOTE_DA_PAGINA)
    .eq('fazenda_id', fazendaId)
    .eq('lote_cocho.ativo', true)
    .eq('situacao', 'encerrado')
    .order('codigo');
  return lerResposta(resposta, (linhas) => sucesso(linhas));
}

export async function lerPastos(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<ReadonlyArray<LinhaDoPastoDaPagina>> {
  const resposta = await cliente
    .from('pasto')
    .select('id, nome, retiro (nome)')
    .eq('fazenda_id', fazendaId)
    .eq('ativo', true)
    .order('nome');
  return lerResposta(resposta, (linhas) => sucesso(linhas));
}

function ehVersaoDaCategoria(valor: unknown): valor is LinhaDaCategoriaAnimal['padrao_versao'] {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'estado' in valor &&
    'numero' in valor &&
    typeof Reflect.get(valor, 'estado') === 'string' &&
    typeof Reflect.get(valor, 'numero') === 'number'
  );
}

export async function lerCategorias(cliente: ClienteSupabase): Leitura<ReadonlyArray<LinhaDaCategoriaAnimal>> {
  const resposta = await cliente
    .from('categoria_animal_vigente')
    .select('id, codigo, nome, ua_referencia, padrao_versao');
  return lerResposta(resposta, (linhas) =>
    sucesso(
      linhas.map((linha) => ({
        ...linha,
        padrao_versao: ehVersaoDaCategoria(linha.padrao_versao) ? linha.padrao_versao : null,
      })),
    ),
  );
}

export async function lerEventos(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<ReadonlyArray<LinhaDoEventoDaPagina>> {
  const resposta = await cliente
    .from('evento')
    .select(COLUNAS_DO_EVENTO)
    .eq('fazenda_id', fazendaId)
    .order('dia_fato', { ascending: false });
  return lerResposta(resposta, (linhas) => sucesso(linhas));
}

export async function lerSuplementos(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<ReadonlyArray<LinhaDoSuplementoDoRebanho>> {
  const resposta = await cliente
    .from('suplemento')
    .select('id, nome, consumo_referencia_g')
    .eq('fazenda_id', fazendaId)
    .eq('ativo', true)
    .order('nome');
  return lerResposta(resposta, (linhas) => sucesso(linhas));
}

export async function lerRacas(cliente: ClienteSupabase, fazendaId: string): Leitura<ReadonlyArray<LinhaDeNome>> {
  const resposta = await cliente
    .from('raca_fazenda')
    .select('id, nome')
    .eq('fazenda_id', fazendaId)
    .eq('ativo', true)
    .order('nome');
  return lerResposta(resposta, (linhas) => sucesso(linhas));
}

export async function lerCausas(cliente: ClienteSupabase): Leitura<ReadonlyArray<LinhaDeCausa>> {
  const resposta = await cliente.from('causa_morte_vigente').select('id, nome, exige_descricao');
  return lerResposta(resposta, (linhas) => sucesso(linhas));
}

export async function lerNomesDasPessoas(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<ReadonlyMap<string, string>> {
  const resposta = await cliente.rpc('pessoas_da_fazenda', { p_fazenda_id: fazendaId });
  if (resposta.error !== null) return new Map();
  return new Map(resposta.data.map((pessoa) => [pessoa.usuario_id, pessoa.nome]));
}

export async function lerPastosPorId(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<ReadonlyMap<string, LinhaDoPastoDaPagina>, FalhaDeConexao>> {
  const pastos = await lerPastos(cliente, fazendaId);
  if (!pastos.ok) return pastos;
  return sucesso(new Map(pastos.valor.map((pasto) => [pasto.id, pasto])));
}

export function respostaSemConexao(status: number): FalhaDeConexao {
  return falhaDaConsulta(status);
}
