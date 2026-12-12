import type {
  DadosDoHistoricoDeDistribuicoesDaTelaDeRotina,
  LancamentoDeDistribuicaoDaTelaDeRotina,
} from '@central/aplicacao';
import { nomeDe } from '../fazendaDoDono/entregasDaFazenda.ts';
import { diaCompleto, diaCurto, horaNoFuso } from '../fazendaDoDono/formatos.ts';
import { numeroDo } from '../fazendaDoDono/lancamentosDoCampo.ts';
import { animaisDiaDosLotes } from '../fazendaDoDono/animaisDiaDosLotes.ts';
import { diasDoPeriodoDe, metasDosLotes } from '../fazendaDoDono/metasDosLotes.ts';
import { loteDoLancamento, pesoDoLancamento } from '../fazendaDoDono/payloadDaDistribuicao.ts';
import type { LinhaDaDistribuicao, LinhasDasDistribuicoes } from '../fazendaDoDono/distribuicoesDaFazenda.ts';
import { PESO_PADRAO_DO_SACO_KG } from './configuracaoDaFazenda.ts';

const ENVIO: Readonly<Record<string, LancamentoDeDistribuicaoDaTelaDeRotina['envio']>> = {
  aceito: 'enviado',
  em_revisao: 'revisao',
  aguardando_aprovacao: 'revisao',
};

function objetoDo(payload: unknown, campo: string): unknown {
  if (typeof payload !== 'object' || payload === null || !(campo in payload)) return null;
  return Reflect.get(payload, campo);
}

function pastoDoEvento(linhas: LinhasDasDistribuicoes, payload: unknown) {
  const cochoId = objetoDo(payload, 'cochoId');
  const cocho = linhas.cochos.find((linha) => linha.id === cochoId);
  return linhas.pastos.find((linha) => linha.id === cocho?.pasto_id);
}

function qualidadeDo(detalhes: unknown): LancamentoDeDistribuicaoDaTelaDeRotina['qualidade'] {
  const ruim = objetoDo(detalhes, 'cochoRuim');
  if (typeof ruim !== 'boolean') return null;
  return ruim ? 'ruim' : 'boa';
}

function reservatorioDo(detalhes: unknown): LancamentoDeDistribuicaoDaTelaDeRotina['reservatorio'] {
  if (typeof detalhes !== 'object' || detalhes === null) return null;
  const reservatorio = objetoDo(detalhes, 'reservatorio');
  if (reservatorio === null || reservatorio === undefined) return 'Não possui';
  return 'Sim';
}

function lancamentoDa(
  linhas: LinhasDasDistribuicoes,
  evento: LinhaDaDistribuicao,
): LancamentoDeDistribuicaoDaTelaDeRotina {
  const detalhes = objetoDo(evento.payload, 'detalhes');
  const pasto = pastoDoEvento(linhas, evento.payload);
  const retiro = linhas.retiros.find((linha) => linha.id === pasto?.retiro_id);
  const lote = loteDoLancamento(linhas, evento.payload);
  const peso = pesoDoLancamento(linhas, evento.payload);
  return {
    id: evento.id,
    data: `${diaCurto(evento.dia_fato)} ${horaNoFuso(evento.registrado_em, linhas.fuso)}`,
    registradoEm: evento.registrado_em,
    autor: nomeDe(linhas.nomes, evento.autor_id),
    loteId: lote.loteId,
    lote: lote.nome,
    cabecas: lote.cabecas,
    metaEmGramas: peso.metaEmGramas,
    pesoDoSacoKg: peso.pesoDoSacoKg,
    pesoKg: peso.pesoKg,
    sacosNoCocho: peso.sacosNoCocho,
    sacosNoReservatorio: peso.sacosNoReservatorio,
    retiro: retiro?.nome ?? 'Sem retiro',
    pasto: pasto?.nome ?? 'Pasto não encontrado',
    noMapa: 'nao',
    sacosAntes: numeroDo(objetoDo(detalhes, 'reservatorio'), 'sacosAntes'),
    sacosAdicionados: peso.sacosNoCocho,
    reservatorio: reservatorioDo(detalhes),
    qualidade: qualidadeDo(detalhes),
    envio: ENVIO[evento.situacao] ?? 'revisao',
  };
}

function pesoUnico(linhas: LinhasDasDistribuicoes): number {
  const usados = new Set(linhas.eventos.map((evento) => objetoDo(evento.payload, 'suplementoId')));
  const pesos = new Set(linhas.pesos.filter((peso) => usados.has(peso.suplementoId)).map((peso) => peso.pesoKg));
  return pesos.size === 1 ? ([...pesos][0] ?? PESO_PADRAO_DO_SACO_KG) : PESO_PADRAO_DO_SACO_KG;
}

export function distribuicoesDaRotina(linhas: LinhasDasDistribuicoes): DadosDoHistoricoDeDistribuicoesDaTelaDeRotina {
  const eventos = linhas.eventos.toSorted((a, b) => b.registrado_em.localeCompare(a.registrado_em));
  const lancamentos = eventos.map((evento) => lancamentoDa(linhas, evento));
  const atendidos = new Set(eventos.map((evento) => pastoDoEvento(linhas, evento.payload)?.id));
  const ativos = linhas.pastos.filter((pasto) => pasto.ativo);
  const retiros = new Set(lancamentos.map((lancamento) => lancamento.retiro));
  return {
    periodo: `${diaCompleto(linhas.inicio)} – ${diaCompleto(linhas.fim)}`,
    inicio: linhas.inicio,
    fim: linhas.fim,
    diasDoPeriodo: diasDoPeriodoDe(linhas),
    animaisDiaPorLote: animaisDiaDosLotes(linhas),
    metasPorLote: metasDosLotes(
      linhas,
      lancamentos.map((lancamento) => ({
        loteId: lancamento.loteId ?? null,
        metaEmGramas: lancamento.metaEmGramas ?? null,
        registradoEm: lancamento.registradoEm ?? '',
      })),
    ),
    retiros: [...retiros].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    kgPorSaco: pesoUnico(linhas),
    sacosNoPeriodo: lancamentos.reduce((soma, lancamento) => soma + lancamento.sacosAdicionados, 0),
    lancamentosNoFiltro: lancamentos.length,
    pastosNoTotal: ativos.length,
    pastosSemDistribuicao: ativos.filter((pasto) => !atendidos.has(pasto.id)).map((pasto) => pasto.nome),
    atualizadoHaMinutos: 0,
    lancamentos,
    anterioresDoReservatorio: (linhas.anterioresDoReservatorio ?? []).map((evento) => lancamentoDa(linhas, evento)),
  };
}
