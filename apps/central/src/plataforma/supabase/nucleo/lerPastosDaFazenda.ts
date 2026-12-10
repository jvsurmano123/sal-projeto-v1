import type { FalhaDeConexao, PadroesVigentes, Relogio } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { criarLeitorDePadroesSupabase } from '../leitorDePadroesSupabase.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { COLUNAS_DO_LOTE_ATIVO, type LinhaDoLoteAtivo } from '../linhasDoRebanho.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import type { LeituraDosPastos, LinhaDaAvaliacaoDePasto, LinhaDoPastoDaTela } from './pastosDaTela.ts';

const COLUNAS_DO_PASTO = `id, nome, retiro (nome), area_oficial_ha, area_calculada_ha, vale_a_calculada, geometria,
  pasto_parametro (pasto_id, aee_fracao, producao_potencial_kg_ms_ha, diferimento_kg_ms_ha,
    oferta_forragem_aguas, oferta_forragem_seca, justificativa, forrageira (codigo, nome)),
  cocho (count)`;

type LinhaDoEvento = { readonly dia_fato: string; readonly payload: unknown };

function campo(payload: unknown, chave: string): unknown {
  if (typeof payload !== 'object' || payload === null || !(chave in payload)) return null;
  const valor: unknown = Reflect.get(payload, chave);
  return valor;
}

function texto(payload: unknown, chave: string): string | undefined {
  const valor = campo(payload, chave);
  return typeof valor === 'string' && valor !== '' ? valor : undefined;
}

function numero(payload: unknown, chave: string): number | undefined {
  const valor = campo(payload, chave);
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

function avaliacaoDaLinha(linha: LinhaDoEvento): LinhaDaAvaliacaoDePasto | undefined {
  const pastoId = texto(linha.payload, 'pastoId');
  if (pastoId === undefined) return undefined;
  return {
    pastoId,
    dia_fato: linha.dia_fato,
    condicao: texto(linha.payload, 'condicao'),
    infestacao: numero(linha.payload, 'infestacao'),
    perfilDeInvasoras: texto(linha.payload, 'perfilInvasoras'),
    aguada: texto(linha.payload, 'aguada'),
    cerca: texto(linha.payload, 'cerca'),
  };
}

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

export type LeituraDaPastagem = LeituraDosPastos & { readonly fuso: string };

export async function lerPastosDaFazenda(
  { cliente, relogio }: Dependencias,
  fazendaId: string,
): Promise<Resultado<LeituraDaPastagem, FalhaDeConexao>> {
  const lerFuso = criarLeitorDoFuso(cliente);
  const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
  if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
  const padroes: Resultado<PadroesVigentes, FalhaDeConexao> =
    await criarLeitorDePadroesSupabase(cliente).lerPadroesVigentes();
  if (!padroes.ok) return padroes;
  const [pastos, lotes, avaliacoes, vedacoes, fuso] = await Promise.all([
    cliente.from('pasto').select(COLUNAS_DO_PASTO).eq('fazenda_id', fazendaId).eq('ativo', true).order('nome'),
    cliente
      .from('lote')
      .select(COLUNAS_DO_LOTE_ATIVO)
      .eq('fazenda_id', fazendaId)
      .eq('situacao', 'ativo')
      .order('nome'),
    cliente
      .from('evento')
      .select('dia_fato, payload')
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'avaliacao_pasto')
      .in('situacao', ['aceito', 'em_revisao'])
      .order('dia_fato', { ascending: false })
      .limit(200),
    cliente.from('periodo_vedacao').select('pasto_id, fim').eq('fazenda_id', fazendaId).eq('ativo', true),
    lerFuso(fazendaId),
  ]);
  if (pastos.error !== null) return falha(falhaDaConsulta(pastos.status));
  if (lotes.error !== null) return falha(falhaDaConsulta(lotes.status));
  if (avaliacoes.error !== null) return falha(falhaDaConsulta(avaliacoes.status));
  if (vedacoes.error !== null) return falha(falhaDaConsulta(vedacoes.status));
  const linhasDosPastos: ReadonlyArray<LinhaDoPastoDaTela> = pastos.data;
  const linhasDosLotes: ReadonlyArray<LinhaDoLoteAtivo> = lotes.data;
  return sucesso({
    hojeIso,
    fuso,
    padroes: padroes.valor,
    pastos: linhasDosPastos,
    lotes: linhasDosLotes,
    avaliacoes: avaliacoes.data.flatMap((linha) => {
      const convertida = avaliacaoDaLinha(linha);
      return convertida === undefined ? [] : [convertida];
    }),
    vedacoes: vedacoes.data,
  });
}
