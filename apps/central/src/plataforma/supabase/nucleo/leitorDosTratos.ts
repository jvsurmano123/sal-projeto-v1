import type { DadosDaTela, DadosDosTratosDaTelaDePastagem, Leitura, Relogio } from '@central/aplicacao';
import { esquemaDaEntradaDosTratos } from '@central/contratos';
import { areaVigenteEmHa, falha, paraDiaDaFazenda, sucesso, type Fuso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { anoDoProximoPlano } from './anoDoPlano.ts';
import { planoDeTratosDoLido, type EventoDeTrato, type LidoDosTratos, type OperacaoLida } from './tratosDoPlano.ts';

const COLUNAS_DO_DOCUMENTO =
  'id, revisao, documento_versao!documento_versao_documento_id_fk (numero, estado, vigente_desde, entrada)';
const COLUNAS_DO_EVENTO = 'dia_fato, autor_id, payload';
const COLUNAS_DA_VIEW = 'operacao_id, nome, insumo_id, dose_kg_ha, mes, pasto_id, area_ha';
const SITUACOES_VALIDAS = ['aceito', 'em_revisao', 'aguardando_aprovacao'];
const FALHA_NO_SERVIDOR = { codigo: 'falha_no_servidor' } as const;
const MES_DE_INICIO = 5;
const MES_DE_FIM = 7;

type Dependencias = {
  readonly cliente: ClienteSupabase;
  readonly relogio: Relogio;
  readonly lerFuso: (fazendaId: string) => Promise<Fuso>;
};

type LinhaDaView = {
  readonly operacao_id: string;
  readonly nome: string;
  readonly insumo_id: string;
  readonly dose_kg_ha: number;
  readonly mes: number;
  readonly pasto_id: string;
  readonly area_ha: number;
};

type LinhaDoEvento = { readonly dia_fato: string; readonly autor_id: string; readonly payload: unknown };

function janelaDaSafra(ano: number) {
  return { inicio: `${String(ano - 1)}-10-01`, fim: `${String(ano)}-09-30` };
}

async function mesDaFazenda({ relogio, lerFuso }: Dependencias, fazendaId: string) {
  try {
    const dia = paraDiaDaFazenda(relogio.agora(), await lerFuso(fazendaId));
    return Number(dia.slice(MES_DE_INICIO, MES_DE_FIM));
  } catch {
    return undefined;
  }
}

function lerDoBanco(cliente: ClienteSupabase, fazendaId: string, ano: number) {
  const { inicio, fim } = janelaDaSafra(ano);
  return Promise.all([
    cliente
      .from('documento')
      .select(COLUNAS_DO_DOCUMENTO)
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'tratos')
      .eq('ano', ano)
      .maybeSingle(),
    cliente.from('trato_operacao_vigente').select(COLUNAS_DA_VIEW).eq('fazenda_id', fazendaId).eq('ano', ano),
    cliente.from('insumo_fazenda').select('id, nome, unidade_uso').eq('fazenda_id', fazendaId).eq('ativo', true),
    cliente
      .from('pasto')
      .select('id, nome, area_oficial_ha, area_calculada_ha, vale_a_calculada')
      .eq('fazenda_id', fazendaId)
      .eq('ativo', true)
      .order('nome'),
    cliente
      .from('evento')
      .select(COLUNAS_DO_EVENTO)
      .eq('fazenda_id', fazendaId)
      .eq('tipo', 'trato_executado')
      .gte('dia_fato', inicio)
      .lte('dia_fato', fim)
      .in('situacao', SITUACOES_VALIDAS),
    cliente.rpc('pessoas_da_fazenda', { p_fazenda_id: fazendaId }),
  ]);
}

type Lido = Awaited<ReturnType<typeof lerDoBanco>>;

function registroDoPayload(payload: unknown): Record<string, unknown> | undefined {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return undefined;
  return Object.fromEntries(Object.entries(payload));
}

function textoDoRegistro(registro: Record<string, unknown>, campo: string) {
  const valor = registro[campo];
  return typeof valor === 'string' ? valor : undefined;
}

function numeroDoRegistro(registro: Record<string, unknown>, campo: string) {
  const valor = registro[campo];
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

function eventoDaLinha(linha: LinhaDoEvento): EventoDeTrato | undefined {
  const registro = registroDoPayload(linha.payload);
  if (registro === undefined) return undefined;
  const operacaoId = textoDoRegistro(registro, 'operacaoId');
  const pastoId = textoDoRegistro(registro, 'pastoId');
  const areaFeitaHa = numeroDoRegistro(registro, 'areaFeitaHa');
  const quantidadeKg = numeroDoRegistro(registro, 'quantidadeKg');
  if (operacaoId === undefined || pastoId === undefined || areaFeitaHa === undefined || quantidadeKg === undefined) {
    return undefined;
  }
  return { operacaoId, pastoId, diaFato: linha.dia_fato, autorId: linha.autor_id, areaFeitaHa, quantidadeKg };
}

function operacoesDaView(linhas: readonly LinhaDaView[]): readonly OperacaoLida[] {
  const porOperacao = new Map<
    string,
    { operacao: Omit<OperacaoLida, 'pastos'>; pastos: { pastoId: string; areaHa: number }[] }
  >();
  for (const linha of linhas) {
    const atual = porOperacao.get(linha.operacao_id) ?? {
      operacao: {
        id: linha.operacao_id,
        nome: linha.nome,
        insumoId: linha.insumo_id,
        doseKgHa: linha.dose_kg_ha,
        mes: linha.mes,
      },
      pastos: [],
    };
    atual.pastos.push({ pastoId: linha.pasto_id, areaHa: linha.area_ha });
    porOperacao.set(linha.operacao_id, atual);
  }
  return [...porOperacao.values()].map(({ operacao, pastos }) => ({ ...operacao, pastos }));
}

function operacoesDoRascunho(entrada: unknown): readonly OperacaoLida[] | undefined {
  const lida = esquemaDaEntradaDosTratos.safeParse(entrada);
  return lida.success ? lida.data.operacoes : undefined;
}

function versoesDoDocumento(documento: Lido[0]['data']) {
  const versoes = documento?.documento_versao ?? [];
  const publicada = versoes.filter((versao) => versao.estado === 'publicada').sort((a, b) => b.numero - a.numero)[0];
  const rascunho = versoes.find((versao) => versao.estado !== 'publicada');
  return { publicada, rascunho };
}

function pessoasDaFazenda(linhas: Lido[5]['data']) {
  return new Map((linhas ?? []).map((pessoa) => [pessoa.usuario_id, pessoa.nome]));
}

function insumosDoLido(linhas: Lido[2]['data']): LidoDosTratos['insumos'] {
  return (linhas ?? []).map((insumo) => ({ id: insumo.id, nome: insumo.nome, unidade: insumo.unidade_uso }));
}

function pastosDoLido(linhas: Lido[3]['data']): LidoDosTratos['pastos'] {
  return (linhas ?? []).map((pasto) => ({
    id: pasto.id,
    nome: pasto.nome,
    areaHa:
      areaVigenteEmHa({
        areaOficialHa: pasto.area_oficial_ha,
        areaCalculadaHa: pasto.area_calculada_ha,
        valeACalculada: pasto.vale_a_calculada,
      }) ?? 0,
  }));
}

function eventosDoLido(linhas: Lido[4]['data']): LidoDosTratos['eventos'] {
  return (linhas ?? []).flatMap((linha) => {
    const evento = eventoDaLinha(linha);
    return evento === undefined ? [] : [evento];
  });
}

function operacoesDoLido(documento: Lido[0]['data'], vigentes: Lido[1]): readonly OperacaoLida[] | undefined {
  const { rascunho } = versoesDoDocumento(documento);
  const doRascunho = operacoesDoRascunho(rascunho?.entrada);
  if (rascunho !== undefined && doRascunho === undefined) return undefined;
  return doRascunho ?? operacoesDaView(vigentes.data ?? []);
}

function montarConteudo(ano: number, mesAtual: number, lido: Lido): LidoDosTratos | undefined {
  const [documento, vigentes, insumos, pastos, eventos, pessoas] = lido;
  const { publicada, rascunho } = versoesDoDocumento(documento.data);
  const operacoes = operacoesDoLido(documento.data, vigentes);
  if (operacoes === undefined) return undefined;
  return {
    ano,
    mesAtual,
    revisao: documento.data?.revisao ?? null,
    versaoPublicada: publicada?.numero ?? 0,
    vigenteDesde: publicada?.vigente_desde ?? null,
    emRascunho: rascunho === undefined ? 'nao' : 'sim',
    operacoes,
    insumos: insumosDoLido(insumos.data),
    pastos: pastosDoLido(pastos.data),
    autores: pessoasDaFazenda(pessoas.data),
    eventos: eventosDoLido(eventos.data),
  };
}

export function criarLeitorDosTratos(dependencias: Dependencias) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDosTratosDaTelaDePastagem>> => {
    const ano = await anoDoProximoPlano(dependencias, fazendaId);
    const mesAtual = await mesDaFazenda(dependencias, fazendaId);
    if (ano === undefined || mesAtual === undefined) return falha(FALHA_NO_SERVIDOR);
    const lido = await lerDoBanco(dependencias.cliente, fazendaId, ano);
    const comErro = lido.find((resposta) => resposta.error !== null);
    if (comErro !== undefined) return falha(falhaDaConsulta(comErro.status));
    const conteudo = montarConteudo(ano, mesAtual, lido);
    return conteudo === undefined
      ? falha(FALHA_NO_SERVIDOR)
      : sucesso({ origem: 'real', conteudo: planoDeTratosDoLido(conteudo) });
  };
}
