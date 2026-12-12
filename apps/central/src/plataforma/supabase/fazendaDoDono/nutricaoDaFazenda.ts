import type { Relogio } from '@central/aplicacao';
import { falha, type Resultado } from '@central/dominio';
import type { ErroDeExemplo } from '../../../funcionalidades/fazenda-do-dono/portas.ts';
import type { LoteDaNutricao, NutricaoDaFazenda } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import { lerPesoDoSacoKg } from '../configuracaoDaFazenda.ts';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { lerNumero, lerRegistro, lerTexto } from '../cliente-rebanho/payloadDoEvento.ts';
import { criarLeitorDoFuso } from '../nucleo/cadastroDaPastagem.ts';
import { lerHojeDaFazenda } from '../nucleo/leituraDoDia.ts';
import { lerUltimoPanPublicado } from '../nutricaoDaPagina/pan.ts';
import { somarDias } from './formatos.ts';

const DIAS_DE_CONSUMO = 7;
const GRAMAS_POR_QUILO = 1000;
const TOLERANCIA_MINERAL = 15;
const TOLERANCIA_PADRAO = 20;
const FAIXA_CRITICA = 2;

export type LinhaDoLoteDaNutricao = {
  readonly id: string;
  readonly nome: string;
  readonly lote_composicao: ReadonlyArray<{
    readonly cabecas: number;
    readonly categoria_animal: { readonly codigo: string; readonly nome: string } | null;
  }>;
  readonly lote_cocho: ReadonlyArray<{ readonly suplemento_id: string }>;
};

export type LinhaDoSuplementoDaNutricao = {
  readonly id: string;
  readonly nome: string;
  readonly tipo: string | null;
  readonly consumo_referencia_g: number | null;
};

export type LinhaDaDistribuicaoDaNutricao = { readonly payload: unknown };

export type PanDaNutricao = {
  readonly celulas: ReadonlyArray<{
    readonly categoria: string;
    readonly mes: number;
    readonly celula:
      | { readonly tipo: 'suplemento'; readonly suplemento: string; readonly consumo: number }
      | { readonly tipo: 'sem_suplementacao' | 'vazia' };
  }>;
  readonly suplementos: ReadonlyArray<{
    readonly suplemento: string;
    readonly custoPorKg: number | { readonly tipo: string };
    readonly pesoDoSaco: number | { readonly tipo: string };
  }>;
};

export type EntradaDaNutricao = {
  readonly lotes: ReadonlyArray<LinhaDoLoteDaNutricao>;
  readonly suplementos: ReadonlyArray<LinhaDoSuplementoDaNutricao>;
  readonly distribuicoes: ReadonlyArray<LinhaDaDistribuicaoDaNutricao>;
  readonly pan: PanDaNutricao | null;
  readonly mes: number;
  readonly pesoDoSacoPadrao: number;
  readonly vePreco: boolean;
};

type AlvoDoPan = { readonly gramas: number | null; readonly suplementoId: string | null };

function alvoDoPan(pan: PanDaNutricao | null, categoria: string | undefined, mes: number): AlvoDoPan {
  const celula = pan?.celulas.find((candidata) => candidata.categoria === categoria && candidata.mes === mes);
  if (celula === undefined || celula.celula.tipo !== 'suplemento') return { gramas: null, suplementoId: null };
  return { gramas: celula.celula.consumo, suplementoId: celula.celula.suplemento };
}

function categoriaDominante(lote: LinhaDoLoteDaNutricao): string | undefined {
  const porCategoria = new Map<string, number>();
  for (const linha of lote.lote_composicao) {
    const codigo = linha.categoria_animal?.codigo;
    if (codigo === undefined) continue;
    porCategoria.set(codigo, (porCategoria.get(codigo) ?? 0) + linha.cabecas);
  }
  let dominante: string | undefined;
  let maior = 0;
  for (const [codigo, cabecas] of porCategoria) {
    if (cabecas > maior) {
      maior = cabecas;
      dominante = codigo;
    }
  }
  return dominante;
}

function cabecasDoLote(lote: LinhaDoLoteDaNutricao): number {
  return lote.lote_composicao.reduce((total, linha) => total + linha.cabecas, 0);
}

function custoPorKg(pan: PanDaNutricao | null, suplementoId: string | null): number | null {
  if (suplementoId === null) return null;
  const custo = pan?.suplementos.find(({ suplemento }) => suplemento === suplementoId)?.custoPorKg;
  return typeof custo === 'number' ? custo : null;
}

function pesoDoSaco(entrada: EntradaDaNutricao, suplementoId: string | undefined): number {
  const doPan = entrada.pan?.suplementos.find(({ suplemento }) => suplemento === suplementoId)?.pesoDoSaco;
  return typeof doPan === 'number' ? doPan : entrada.pesoDoSacoPadrao;
}

function quilosPorLote(entrada: EntradaDaNutricao): ReadonlyMap<string, number> {
  const quilos = new Map<string, number>();
  for (const distribuicao of entrada.distribuicoes) {
    const registro = lerRegistro(distribuicao.payload);
    const loteId = lerTexto(registro?.['loteId']);
    const sacos = lerNumero(registro?.['sacos']) ?? 0;
    if (loteId === undefined || sacos <= 0) continue;
    const suplementoId = lerTexto(registro?.['suplementoId']);
    quilos.set(loteId, (quilos.get(loteId) ?? 0) + sacos * pesoDoSaco(entrada, suplementoId));
  }
  return quilos;
}

function toleranciaDoSuplemento(tipo: string | null): number {
  return tipo === 'mineral' ? TOLERANCIA_MINERAL : TOLERANCIA_PADRAO;
}

function situacaoDoConsumo(
  consumo: number | null,
  alvo: number | null,
  tolerancia: number,
): LoteDaNutricao['situacao'] {
  if (consumo === null || alvo === null || alvo === 0) return 'sem_base';
  const variacao = Math.abs((consumo / alvo - 1) * 100);
  if (variacao <= tolerancia) return 'ok';
  return variacao <= tolerancia * FAIXA_CRITICA ? 'warning' : 'danger';
}

function consumoDoLote(lote: LinhaDoLoteDaNutricao, quilos: ReadonlyMap<string, number>): number | null {
  const daSemana = quilos.get(lote.id);
  const cabecas = cabecasDoLote(lote);
  if (daSemana === undefined || cabecas === 0) return null;
  return Math.round((daSemana / cabecas / DIAS_DE_CONSUMO) * GRAMAS_POR_QUILO);
}

function alvoDoLote(
  entrada: EntradaDaNutricao,
  lote: LinhaDoLoteDaNutricao,
  suplemento: LinhaDoSuplementoDaNutricao | undefined,
): number | null {
  const doPan = alvoDoPan(entrada.pan, categoriaDominante(lote), entrada.mes);
  if (doPan.gramas !== null) return doPan.gramas;
  return suplemento?.consumo_referencia_g ?? null;
}

function custoDoLote(entrada: EntradaDaNutricao, consumo: number | null, suplementoId: string | null): number | null {
  if (!entrada.vePreco || consumo === null) return null;
  const custo = custoPorKg(entrada.pan, suplementoId);
  return custo === null ? null : (consumo / GRAMAS_POR_QUILO) * custo;
}

function loteDaNutricao(
  entrada: EntradaDaNutricao,
  lote: LinhaDoLoteDaNutricao,
  quilos: ReadonlyMap<string, number>,
): LoteDaNutricao {
  const cocho = lote.lote_cocho[0];
  const suplemento = entrada.suplementos.find((candidato) => candidato.id === cocho?.suplemento_id);
  const consumo = consumoDoLote(lote, quilos);
  const alvo = alvoDoLote(entrada, lote, suplemento);
  const doPan = alvoDoPan(entrada.pan, categoriaDominante(lote), entrada.mes);
  return {
    id: lote.id,
    lote: lote.nome,
    suplemento: suplemento?.nome ?? 'Sem suplemento',
    consumoGramas: consumo,
    alvoGramas: alvo,
    custoPorCabeca: custoDoLote(entrada, consumo, doPan.suplementoId ?? cocho?.suplemento_id ?? null),
    situacao: situacaoDoConsumo(consumo, alvo, toleranciaDoSuplemento(suplemento?.tipo ?? null)),
  };
}

function demandaDaSemana(entrada: EntradaDaNutricao, lotes: ReadonlyArray<LoteDaNutricao>): number | null {
  const comAlvo = lotes.filter(
    (lote): lote is LoteDaNutricao & { readonly alvoGramas: number } => lote.alvoGramas !== null,
  );
  if (comAlvo.length === 0) return null;
  const quilosPorDia = comAlvo.reduce((soma, lote) => {
    const doLote = entrada.lotes.find((candidato) => candidato.id === lote.id);
    if (doLote === undefined) return soma;
    return soma + (cabecasDoLote(doLote) * lote.alvoGramas) / GRAMAS_POR_QUILO;
  }, 0);
  return Math.round(quilosPorDia * DIAS_DE_CONSUMO);
}

export function nutricaoDaFazenda(entrada: EntradaDaNutricao): NutricaoDaFazenda {
  const quilos = quilosPorLote(entrada);
  const lotes = entrada.lotes.map((lote) => loteDaNutricao(entrada, lote, quilos));
  return {
    demandaDaSemanaKg: demandaDaSemana(entrada, lotes),
    diasDeConsumo: DIAS_DE_CONSUMO,
    lotes,
  };
}

export function criarLeitorDaNutricaoDaFazenda(cliente: ClienteSupabase, relogio: Relogio) {
  const lerFuso = criarLeitorDoFuso(cliente);
  return async (fazendaId: string): Promise<Resultado<NutricaoDaFazenda, ErroDeExemplo>> => {
    const hoje = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
    if (hoje === null) return falha({ codigo: 'falha_no_servidor' });
    const [lotes, suplementos, distribuicoes, pan, pesoDoSaco, reais] = await Promise.all([
      cliente
        .from('lote')
        .select('id, nome, lote_composicao (cabecas, categoria_animal (codigo, nome)), lote_cocho (suplemento_id)')
        .eq('fazenda_id', fazendaId)
        .eq('situacao', 'ativo')
        .order('nome'),
      cliente
        .from('suplemento')
        .select('id, nome, tipo, consumo_referencia_g')
        .eq('fazenda_id', fazendaId)
        .eq('ativo', true)
        .order('nome'),
      cliente
        .from('distribuicao_valendo')
        .select('payload')
        .eq('fazenda_id', fazendaId)
        .eq('tipo', 'distribuicao')
        .in('situacao', ['aceito', 'em_revisao'])
        .gte('dia_fato', somarDias(hoje, -(DIAS_DE_CONSUMO - 1))),
      lerUltimoPanPublicado(cliente, fazendaId),
      lerPesoDoSacoKg(cliente, fazendaId),
      cliente.rpc('ve_valores_em_reais', { p_fazenda_id: fazendaId }),
    ]);
    if (!pan.ok) return falha(pan.erro);
    if (lotes.error !== null) return falha({ codigo: 'falha_no_servidor' });
    if (suplementos.error !== null) return falha({ codigo: 'falha_no_servidor' });
    if (distribuicoes.error !== null) return falha({ codigo: 'falha_no_servidor' });
    if (reais.error !== null) return falha({ codigo: 'falha_no_servidor' });
    return {
      ok: true,
      valor: nutricaoDaFazenda({
        lotes: lotes.data,
        suplementos: suplementos.data,
        distribuicoes: distribuicoes.data,
        pan: pan.valor === null ? null : pan.valor.versao,
        mes: Number(hoje.slice(5, 7)),
        pesoDoSacoPadrao: pesoDoSaco,
        vePreco: reais.data,
      }),
    };
  };
}
