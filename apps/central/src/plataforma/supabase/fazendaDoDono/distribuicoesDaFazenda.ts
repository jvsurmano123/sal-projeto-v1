import type { DistribuicaoLancada, HistoricoDeDistribuicoes } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import { nomeDe } from './entregasDaFazenda.ts';
import {
  DIAS_DO_HISTORICO as DIAS,
  type LinhaDaDistribuicao,
  type LinhasDasDistribuicoes,
} from './linhasDasDistribuicoes.ts';
import { diaCompleto, diaComSemana, horaNoFuso } from './formatos.ts';
import { numeroDo } from './lancamentosDoCampo.ts';
import { animaisDiaDosLotes } from './animaisDiaDosLotes.ts';
import { diasDoPeriodoDe, metasDosLotes } from './metasDosLotes.ts';
import { loteDoLancamento, pesoDoLancamento } from './payloadDaDistribuicao.ts';

export { DIAS_DO_HISTORICO } from './linhasDasDistribuicoes.ts';
export type { LinhaDaDistribuicao, LinhasDasDistribuicoes } from './linhasDasDistribuicoes.ts';

function objetoDo(payload: unknown, campo: string): unknown {
  if (typeof payload !== 'object' || payload === null || !(campo in payload)) return null;
  const valor: unknown = Reflect.get(payload, campo);
  return valor;
}

function textoDo(payload: unknown, campo: string): string | null {
  const valor = objetoDo(payload, campo);
  return typeof valor === 'string' ? valor : null;
}

function cochoDe(detalhes: unknown): DistribuicaoLancada['cocho'] {
  const ruim = objetoDo(detalhes, 'cochoRuim');
  if (typeof ruim !== 'boolean') return 'sem_dado';
  return ruim ? 'ruim' : 'boa';
}

function sobraDe(detalhes: unknown): DistribuicaoLancada['sobraAntes'] {
  const antes = numeroDo(objetoDo(detalhes, 'reservatorio'), 'sacosAntes');
  if (antes === null) return 'sem_dado';
  return antes > 0 ? 'sim' : 'nao';
}

function localDe(detalhes: unknown): string {
  const precisao = numeroDo(objetoDo(detalhes, 'local'), 'precisaoEmMetros');
  return precisao === null ? 'sem local' : `GPS ± ${String(Math.round(precisao))} m`;
}

const ENVIO: Readonly<Record<string, DistribuicaoLancada['envio']>> = {
  aceito: 'enviado',
  aguardando_aprovacao: 'aguardando',
  em_revisao: 'problema',
};

function pastoDoEvento(linhas: LinhasDasDistribuicoes, payload: unknown) {
  const cocho = linhas.cochos.find((linha) => linha.id === textoDo(payload, 'cochoId'));
  return linhas.pastos.find((linha) => linha.id === cocho?.pasto_id);
}

function lancamentoDa(linhas: LinhasDasDistribuicoes, evento: LinhaDaDistribuicao): DistribuicaoLancada {
  const detalhes = objetoDo(evento.payload, 'detalhes');
  const pasto = pastoDoEvento(linhas, evento.payload);
  const retiro = linhas.retiros.find((linha) => linha.id === pasto?.retiro_id);
  const lote = loteDoLancamento(linhas, evento.payload);
  const peso = pesoDoLancamento(linhas, evento.payload);
  return {
    id: evento.id,
    dia: diaComSemana(evento.dia_fato),
    registradoEm: evento.registrado_em,
    sacosNoCocho: peso.sacosNoCocho,
    sacosNoReservatorio: peso.sacosNoReservatorio,
    sacosAntes: numeroDo(objetoDo(detalhes, 'reservatorio'), 'sacosAntes'),
    lote: lote.nome,
    loteId: lote.loteId,
    cabecas: lote.cabecas,
    metaEmGramas: peso.metaEmGramas,
    pesoDoSacoKg: peso.pesoDoSacoKg,
    pesoKg: peso.pesoKg,
    pasto: pasto?.nome ?? 'Pasto não encontrado',
    retiro: retiro?.nome ?? 'Sem retiro',
    sacos: peso.sacosNoCocho,
    cocho: cochoDe(detalhes),
    sobraAntes: sobraDe(detalhes),
    local: localDe(detalhes),
    localAlerta: 'nao',
    lancadoPor: nomeDe(linhas.nomes, evento.autor_id),
    envio: ENVIO[evento.situacao] ?? 'problema',
  };
}

function pesoUnico(linhas: LinhasDasDistribuicoes): number | null {
  const usados = new Set(linhas.eventos.map((evento) => textoDo(evento.payload, 'suplementoId')));
  const pesos = new Set(linhas.pesos.filter((peso) => usados.has(peso.suplementoId)).map((peso) => peso.pesoKg));
  return pesos.size === 1 ? ([...pesos][0] ?? null) : null;
}

export function distribuicoesDaFazenda(linhas: LinhasDasDistribuicoes): HistoricoDeDistribuicoes {
  const eventos = linhas.eventos.toSorted((a, b) => b.registrado_em.localeCompare(a.registrado_em));
  const lancamentos = eventos.map((evento) => lancamentoDa(linhas, evento));
  const atendidos = new Set(eventos.map((evento) => pastoDoEvento(linhas, evento.payload)?.id));
  const ativos = linhas.pastos.filter((pasto) => pasto.ativo);
  const retiros = new Set(lancamentos.map((lancamento) => lancamento.retiro));
  return {
    periodo: `${diaCompleto(linhas.inicio)} – ${diaCompleto(linhas.fim)}`,
    inicio: linhas.inicio,
    fim: linhas.fim,
    retiros: [...retiros].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    pastosAtendidos: ativos.filter((pasto) => atendidos.has(pasto.id)).length,
    pastosTotal: ativos.length,
    pastosSemDistribuicao: ativos.filter((pasto) => !atendidos.has(pasto.id)).map((pasto) => pasto.nome),
    pesoDoSacoKg: pesoUnico(linhas),
    atualizadoAs: horaNoFuso(linhas.agora, linhas.fuso),
    totalDeLancamentos: lancamentos.length,
    totalDeSacos: lancamentos.reduce((soma, lancamento) => soma + lancamento.sacos, 0),
    lancamentosPorDia: (lancamentos.length / DIAS).toLocaleString('pt-BR', { maximumFractionDigits: 1 }),
    lancamentosComCochoRuim: lancamentos.filter((lancamento) => lancamento.cocho === 'ruim').length,
    diasDoPeriodo: diasDoPeriodoDe(linhas),
    metasPorLote: metasDosLotes(linhas, lancamentos),
    animaisDiaPorLote: animaisDiaDosLotes(linhas),
    lancamentos,
    anterioresDoReservatorio: (linhas.anterioresDoReservatorio ?? []).map((evento) => lancamentoDa(linhas, evento)),
  };
}
