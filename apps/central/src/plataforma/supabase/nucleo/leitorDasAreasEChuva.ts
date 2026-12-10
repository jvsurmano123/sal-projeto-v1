import type {
  DadosDaAnaliseDaTelaDePastagem,
  DadosDaTela,
  DadosDeAreasEChuvaDaTelaDePastagem,
  Leitura,
  PluviometroDaTelaDePastagem,
  Relogio,
} from '@central/aplicacao';
import { analisarPastagens, falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaPrimeiraResposta } from './auxiliaresDoPbc.ts';
import { criarLeitorDoFuso } from './cadastroDaPastagem.ts';
import { lerHojeDaFazenda } from './leituraDoDia.ts';
import { lerPastosDaFazenda } from './lerPastosDaFazenda.ts';
import { pastosDaTela } from './pastosDaTela.ts';

const FAIXAS_DA_EFICIENCIA = { boa: 80, media: 60 };

type Dependencias = { readonly cliente: ClienteSupabase; readonly relogio: Relogio };

export function criarLeitorDaAnaliseDaPastagem(dependencias: Dependencias) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDaAnaliseDaTelaDePastagem>> => {
    const leitura = await lerPastosDaFazenda(dependencias, fazendaId);
    if (!leitura.ok) return falha(leitura.erro);
    const pastos = pastosDaTela(leitura.valor);
    const analise = analisarPastagens(
      pastos.map((pasto) => ({
        areaHa: pasto.areaHa,
        areaEfetivaHa: pasto.areaEfetivaHa,
        infestacao: pasto.perfilDeInvasoras === 'sem base' ? null : pasto.nivelDeInfestacao,
      })),
      FAIXAS_DA_EFICIENCIA,
    );
    return sucesso({
      origem: 'real',
      conteudo: {
        pastos,
        faixasDaEficiencia: FAIXAS_DA_EFICIENCIA,
        eficienciaDeArea: analise.eficienciaDeArea,
        semAvaliacao: analise.pastosComAvaliacao === 0,
      },
    });
  };
}

type LinhaDaArea = {
  readonly id: string;
  readonly nome: string;
  readonly origem: string;
  readonly tipo: string;
  readonly area_ha: number;
  readonly kg_ms_por_ha: number;
  readonly meses: unknown;
};

type LinhaDoPluviometro = { readonly id: string; readonly nome: string };
type LinhaDaChuva = { readonly dia_fato: string; readonly payload: unknown };

function campo(payload: unknown, chave: string): unknown {
  if (typeof payload !== 'object' || payload === null || !(chave in payload)) return null;
  const valor: unknown = Reflect.get(payload, chave);
  return valor;
}

function leiturasDoEvento(payload: unknown): ReadonlyArray<{ pluviometroId: string; milimetros: number }> {
  const bruto: unknown = campo(payload, 'leituras');
  const leituras: ReadonlyArray<unknown> = Array.isArray(bruto) ? bruto.map((item: unknown) => item) : [];
  return leituras.flatMap((leitura) => {
    const id = campo(leitura, 'pluviometroId');
    const milimetros = campo(leitura, 'milimetros');
    return typeof id === 'string' && typeof milimetros === 'number' && Number.isFinite(milimetros)
      ? [{ pluviometroId: id, milimetros }]
      : [];
  });
}

function mesesDaArea(valor: unknown): ReadonlyArray<'pastejo' | 'lavoura' | 'livre'> {
  if (!Array.isArray(valor) || valor.length !== 12) return Array.from({ length: 12 }, () => 'livre' as const);
  return valor.map((mes: unknown) => (mes === 'pastejo' || mes === 'lavoura' ? mes : 'livre'));
}

function diasDesde(hojeIso: string, diaIso: string): number {
  const hoje = new Date(`${hojeIso}T12:00:00Z`).getTime();
  const dia = new Date(`${diaIso}T12:00:00Z`).getTime();
  return Math.max(0, Math.round((hoje - dia) / 86_400_000));
}

type SeriesDoPluviometro = {
  readonly anoAtual: (number | null)[];
  readonly anoAnterior: number[];
  readonly mediaHistorica: number[];
  readonly anos: number;
  readonly ultimaLeitura: string | null;
};

function acumularEvento(porAnoEMes: Map<number, number[]>, id: string, evento: LinhaDaChuva): string | null {
  const mes = Number(evento.dia_fato.slice(5, 7));
  const ano = Number(evento.dia_fato.slice(0, 4));
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return null;
  let lido = false;
  for (const leitura of leiturasDoEvento(evento.payload)) {
    if (leitura.pluviometroId !== id) continue;
    const meses = porAnoEMes.get(ano) ?? Array.from({ length: 12 }, () => 0);
    const indice = mes - 1;
    meses[indice] = (meses[indice] ?? 0) + leitura.milimetros;
    porAnoEMes.set(ano, meses);
    lido = true;
  }
  return lido ? evento.dia_fato : null;
}

function mesesDo(porAnoEMes: ReadonlyMap<number, number[]>, ano: number, vazio: number | null): (number | null)[] {
  const meses = porAnoEMes.get(ano);
  return meses === undefined ? Array.from({ length: 12 }, () => vazio) : meses.map((valor) => valor);
}

function mediaDosMeses(porAnoEMes: ReadonlyMap<number, number[]>, anos: ReadonlyArray<number>): number[] {
  return Array.from({ length: 12 }, (_, indice) => {
    const valores = anos.flatMap((ano) => {
      const valor = porAnoEMes.get(ano)?.[indice];
      return valor === undefined ? [] : [valor];
    });
    return valores.length === 0 ? 0 : valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
  });
}

function seriesDoPluviometro(id: string, eventos: ReadonlyArray<LinhaDaChuva>, anoAtual: number): SeriesDoPluviometro {
  const porAnoEMes = new Map<number, number[]>();
  let ultimaLeitura: string | null = null;
  for (const evento of eventos) {
    const lido = acumularEvento(porAnoEMes, id, evento);
    if (lido !== null && (ultimaLeitura === null || lido > ultimaLeitura)) ultimaLeitura = lido;
  }
  const anosAnteriores = [...porAnoEMes.keys()].filter((ano) => ano < anoAtual);
  return {
    anoAtual: mesesDo(porAnoEMes, anoAtual, null),
    anoAnterior: mesesDo(porAnoEMes, anoAtual - 1, 0).map((valor) => valor ?? 0),
    mediaHistorica: mediaDosMeses(porAnoEMes, anosAnteriores),
    anos: anosAnteriores.length,
    ultimaLeitura,
  };
}

type EntradaDosPluviometros = {
  readonly linhas: ReadonlyArray<LinhaDoPluviometro>;
  readonly chuvas: ReadonlyArray<LinhaDaChuva>;
  readonly hojeIso: string;
  readonly ano: number;
};

function pluviometrosDaTela({ linhas, chuvas, hojeIso, ano }: EntradaDosPluviometros): {
  readonly pluviometros: PluviometroDaTelaDePastagem[];
  readonly anosDaMedia: number;
} {
  const series = linhas.map((pluviometro) => ({
    pluviometro,
    serie: seriesDoPluviometro(pluviometro.id, chuvas, ano),
  }));
  return {
    pluviometros: series.map(({ pluviometro, serie }) => ({
      id: pluviometro.id,
      nome: pluviometro.nome,
      semLeituraHaDias: serie.ultimaLeitura === null ? null : diasDesde(hojeIso, serie.ultimaLeitura),
      anoAtual: serie.anoAtual,
      mediaHistorica: serie.mediaHistorica,
      anoAnterior: serie.anoAnterior,
    })),
    anosDaMedia: series[0]?.serie.anos ?? 0,
  };
}

function areasDaTela(linhas: ReadonlyArray<LinhaDaArea>) {
  return linhas.map((area) => ({
    id: area.id,
    nome: area.nome,
    origem: area.origem,
    areaHa: area.area_ha,
    tipo: area.tipo,
    meses: mesesDaArea(area.meses),
    kgMsPorHa: area.kg_ms_por_ha,
  }));
}

export function criarLeitorDasAreasEChuva({ cliente, relogio }: Dependencias) {
  const lerFuso = criarLeitorDoFuso(cliente);
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDeAreasEChuvaDaTelaDePastagem>> => {
    const hojeIso = await lerHojeDaFazenda(relogio, lerFuso, fazendaId);
    if (hojeIso === null) return falha({ codigo: 'falha_no_servidor' });
    const [areas, pluviometros, chuvas] = await Promise.all([
      cliente
        .from('area_integrada')
        .select('id, nome, origem, tipo, area_ha, kg_ms_por_ha, meses')
        .eq('fazenda_id', fazendaId)
        .eq('ativo', true)
        .order('nome'),
      cliente.from('pluviometro').select('id, nome').eq('fazenda_id', fazendaId).eq('ativo', true).order('nome'),
      cliente
        .from('evento')
        .select('dia_fato, payload')
        .eq('fazenda_id', fazendaId)
        .eq('tipo', 'chuva')
        .in('situacao', ['aceito', 'em_revisao'])
        .order('dia_fato', { ascending: false })
        .limit(2000),
    ]);
    const falhaDasRespostas = falhaDaPrimeiraResposta([areas, pluviometros, chuvas]);
    if (falhaDasRespostas !== undefined) return falha(falhaDasRespostas);
    const ano = Number(hojeIso.slice(0, 4));
    const chuva = pluviometrosDaTela({ linhas: pluviometros.data ?? [], chuvas: chuvas.data ?? [], hojeIso, ano });
    return sucesso({
      origem: 'real',
      conteudo: {
        ano,
        mesEmAndamento: Number(hojeIso.slice(5, 7)),
        dataDeCorte: `${hojeIso.slice(8, 10)}/${hojeIso.slice(5, 7)}`,
        anosDaMedia: chuva.anosDaMedia,
        areas: areasDaTela(areas.data ?? []),
        pluviometros: chuva.pluviometros,
      },
    });
  };
}
