import {
  avaliacaoDoPastoDoEvento,
  type FalhaDeConexao,
  type LeituraDosPastos,
  type LinhaDoPastoDaTela,
  type PadroesVigentes,
  type Relogio,
} from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { criarLeitorDePadroesSupabase } from '../leitorDePadroesSupabase.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { COLUNAS_DO_LOTE_ATIVO, type LinhaDoLoteAtivo } from '../linhasDoRebanho.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';

const COLUNAS_DO_PASTO = `id, nome, retiro (nome), area_oficial_ha, area_calculada_ha, vale_a_calculada, geometria,
  pasto_parametro (pasto_id, aee_fracao, producao_potencial_kg_ms_ha, diferimento_kg_ms_ha,
    oferta_forragem_aguas, oferta_forragem_seca, justificativa, forrageira (codigo, nome)),
  cocho (count)`;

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
      const convertida = avaliacaoDoPastoDoEvento(linha);
      return convertida === undefined ? [] : [convertida];
    }),
    vedacoes: vedacoes.data,
  });
}
