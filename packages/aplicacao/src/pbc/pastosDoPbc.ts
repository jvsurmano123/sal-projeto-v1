import type { PastoDaTelaDePastagem } from '../pagina-do-cliente/index.ts';
import type { PadroesVigentes } from '../pastagem/portas.ts';
import {
  areaVigenteEmHa,
  capacidadeDeSuporteDoPasto,
  criarFracao,
  paraUaPorHectare,
  parametrosEfetivosDoPasto,
  uaDoLote,
  type AjusteLocalDoPasto,
  type PadraoDoPasto,
  type TabelaDeUaDeReferencia,
} from '@central/dominio';
import { linhaDaComposicaoDaLinha, type LinhaDoLoteAtivo } from './composicaoDoLote.ts';

const MS_POR_DIA = 86_400_000;

export type LinhaDaAvaliacaoDePasto = {
  readonly pastoId: string;
  readonly dia_fato: string;
  readonly condicao: string | undefined;
  readonly infestacao: number | undefined;
  readonly perfilDeInvasoras: string | undefined;
  readonly aguada: string | undefined;
  readonly cerca: string | undefined;
};

export type LinhaDoParametroDaTela = {
  readonly pasto_id: string;
  readonly aee_fracao: number;
  readonly producao_potencial_kg_ms_ha: number | null;
  readonly diferimento_kg_ms_ha: number | null;
  readonly oferta_forragem_aguas: number | null;
  readonly oferta_forragem_seca: number | null;
  readonly justificativa: string | null;
  readonly forrageira: { readonly codigo: string; readonly nome: string } | null;
};

export type LinhaDoPastoDaTela = {
  readonly id: string;
  readonly nome: string;
  readonly retiro: { readonly nome: string } | null;
  readonly area_oficial_ha: number | null;
  readonly area_calculada_ha: number | null;
  readonly vale_a_calculada: boolean;
  readonly pasto_parametro: ReadonlyArray<LinhaDoParametroDaTela>;
  readonly cocho: ReadonlyArray<{ readonly count: number }>;
  readonly geometria: unknown;
};

export type LeituraDosPastos = {
  readonly pastos: ReadonlyArray<LinhaDoPastoDaTela>;
  readonly lotes: ReadonlyArray<LinhaDoLoteAtivo>;
  readonly avaliacoes: ReadonlyArray<LinhaDaAvaliacaoDePasto>;
  readonly vedacoes: ReadonlyArray<{ readonly pasto_id: string; readonly fim: string }>;
  readonly padroes: PadroesVigentes;
  readonly hojeIso: string;
};

type LoteNoPasto = {
  readonly nomes: readonly string[];
  readonly cabecas: number;
  readonly ua: number;
  readonly semPesagem: boolean;
};

function ajusteDaLinha(linha: LinhaDoParametroDaTela): AjusteLocalDoPasto | undefined {
  const valores: {
    producaoPotencial?: number;
    diferimento?: number;
    ofertaDeForragemNasAguas?: number;
    ofertaDeForragemNaSeca?: number;
  } = {};
  if (linha.producao_potencial_kg_ms_ha !== null) valores.producaoPotencial = linha.producao_potencial_kg_ms_ha;
  if (linha.diferimento_kg_ms_ha !== null) valores.diferimento = linha.diferimento_kg_ms_ha;
  if (linha.oferta_forragem_aguas !== null) valores.ofertaDeForragemNasAguas = linha.oferta_forragem_aguas;
  if (linha.oferta_forragem_seca !== null) valores.ofertaDeForragemNaSeca = linha.oferta_forragem_seca;
  if (linha.justificativa === null || Object.keys(valores).length === 0) return undefined;
  return { justificativa: linha.justificativa, valores };
}

function padraoDoPasto(linha: LinhaDoParametroDaTela, padroes: PadroesVigentes): PadraoDoPasto | undefined {
  const forrageira =
    linha.forrageira === null ? undefined : padroes.forrageiras.parametros.get(linha.forrageira.codigo);
  if (forrageira === undefined) return undefined;
  return { forrageira, manejoDaFazenda: padroes.parametrosDeManejo.manejo };
}

function suporteUaHa(linha: LinhaDoParametroDaTela | undefined, padroes: PadroesVigentes): number {
  if (linha === undefined) return 0;
  const padrao = padraoDoPasto(linha, padroes);
  if (padrao === undefined) return 0;
  const efetivos = parametrosEfetivosDoPasto(padrao, ajusteDaLinha(linha));
  if (!efetivos.ok) return 0;
  const fracao = criarFracao(1);
  if (!fracao.ok) return 0;
  const suporte = capacidadeDeSuporteDoPasto({ parametros: efetivos.valor, fracaoDeProducaoEfetiva: fracao.valor });
  if (!suporte.ok) return 0;
  return paraUaPorHectare(suporte.valor.mediaDoAno);
}

function lotesDoPasto(
  pastoId: string,
  lotes: ReadonlyArray<LinhaDoLoteAtivo>,
  tabela: TabelaDeUaDeReferencia,
): LoteNoPasto {
  const doPasto = lotes.filter((lote) => lote.local_tipo === 'pasto' && lote.local_id === pastoId);
  let cabecas = 0;
  let ua = 0;
  let semPesagem = false;
  for (const lote of doPasto) {
    const composicao = lote.lote_composicao.flatMap((linha) => {
      const convertida = linhaDaComposicaoDaLinha(linha);
      return convertida.ok ? [convertida.valor] : [];
    });
    cabecas += composicao.reduce((soma, linha) => soma + linha.cabecas, 0);
    const unidades = uaDoLote(composicao, tabela);
    if (unidades.situacao === 'sem_base') {
      semPesagem = true;
    } else {
      ua += unidades.unidadesAnimais;
      if (unidades.origem === 'estimado') semPesagem = true;
    }
  }
  return { nomes: doPasto.map((lote) => lote.nome), cabecas, ua, semPesagem };
}

function ultimaAvaliacao(pastoId: string, avaliacoes: ReadonlyArray<LinhaDaAvaliacaoDePasto>) {
  return avaliacoes
    .filter((avaliacao) => avaliacao.pastoId === pastoId)
    .sort((a, b) => b.dia_fato.localeCompare(a.dia_fato))[0];
}

function condicaoDaAvaliacao(valor: string | undefined): 'boa' | 'media' | 'ruim' {
  if (valor === 'boa' || valor === 'ruim') return valor;
  return 'media';
}

function condicaoDaCerca(valor: string | undefined): 'boa' | 'regular' | 'ruim' {
  if (valor === 'boa' || valor === 'ruim') return valor;
  return 'regular';
}

function diasDeVedacao(pastoId: string, vedacoes: LeituraDosPastos['vedacoes'], hojeIso: string): number | null {
  const vedacao = vedacoes
    .filter((linha) => linha.pasto_id === pastoId && linha.fim >= hojeIso)
    .sort((a, b) => a.fim.localeCompare(b.fim))[0];
  if (vedacao === undefined) return null;
  const hoje = new Date(`${hojeIso}T12:00:00Z`).getTime();
  const fim = new Date(`${vedacao.fim}T12:00:00Z`).getTime();
  return Math.max(0, Math.round((fim - hoje) / MS_POR_DIA));
}

type GeometriaDoPasto = {
  readonly areaHa: number;
  readonly areaEfetivaHa: number;
  readonly suporteUaHa: number;
  readonly capim: string;
};

function geometriaDoPasto(linha: LinhaDoPastoDaTela, padroes: PadroesVigentes): GeometriaDoPasto | undefined {
  const area = areaVigenteEmHa({
    areaOficialHa: linha.area_oficial_ha,
    areaCalculadaHa: linha.area_calculada_ha,
    valeACalculada: linha.vale_a_calculada,
  });
  const parametro = linha.pasto_parametro[0];
  const fracao = criarFracao(parametro === undefined ? 1 : parametro.aee_fracao);
  if (area === null || !fracao.ok) return undefined;
  return {
    areaHa: area,
    areaEfetivaHa: area * fracao.valor,
    suporteUaHa: suporteUaHa(parametro, padroes),
    capim: parametro?.forrageira?.nome ?? 'sem base',
  };
}

type DadosDaAvaliacao = {
  readonly condicao: 'boa' | 'media' | 'ruim';
  readonly infestacao: number;
  readonly perfilDeInvasoras: string;
  readonly aguada: string;
  readonly cerca: string;
  readonly condicaoDaCerca: 'boa' | 'regular' | 'ruim';
};

type CampoDeTextoDaAvaliacao = 'condicao' | 'perfilDeInvasoras' | 'aguada' | 'cerca';

function campoDaAvaliacao(avaliacao: LinhaDaAvaliacaoDePasto | undefined, chave: CampoDeTextoDaAvaliacao): string {
  const valor = avaliacao?.[chave];
  return typeof valor === 'string' && valor !== '' ? valor : 'sem base';
}

function dadosDaAvaliacao(avaliacao: LinhaDaAvaliacaoDePasto | undefined): DadosDaAvaliacao {
  const cerca = campoDaAvaliacao(avaliacao, 'cerca');
  return {
    condicao: condicaoDaAvaliacao(campoDaAvaliacao(avaliacao, 'condicao')),
    infestacao: avaliacao?.infestacao ?? 0,
    perfilDeInvasoras: campoDaAvaliacao(avaliacao, 'perfilDeInvasoras'),
    aguada: campoDaAvaliacao(avaliacao, 'aguada'),
    cerca,
    condicaoDaCerca: condicaoDaCerca(cerca === 'sem base' ? undefined : cerca),
  };
}

function lotacaoUaHa(areaEfetivaHa: number, lote: LoteNoPasto): number | null {
  if (areaEfetivaHa === 0 || lote.cabecas === 0) return null;
  return lote.ua / areaEfetivaHa;
}

function anelDaGeometria(tipo: unknown, coordenadas: unknown): unknown {
  if (!Array.isArray(coordenadas)) return null;
  if (tipo === 'Polygon') return coordenadas[0];
  const primeiro: unknown = coordenadas[0];
  return tipo === 'MultiPolygon' && Array.isArray(primeiro) ? primeiro[0] : null;
}

function pontosDaGeometria(geometria: unknown): ReadonlyArray<readonly [number, number]> {
  if (typeof geometria !== 'object' || geometria === null) return [];
  const tipo: unknown = Reflect.get(geometria, 'type');
  const coordenadas: unknown = Reflect.get(geometria, 'coordinates');
  const anel = anelDaGeometria(tipo, coordenadas);
  if (!Array.isArray(anel)) return [];
  return anel.flatMap((ponto) =>
    Array.isArray(ponto) && typeof ponto[0] === 'number' && typeof ponto[1] === 'number'
      ? [[ponto[1], ponto[0]] as const]
      : [],
  );
}

function camposDaAvaliacao(avaliacao: DadosDaAvaliacao) {
  return {
    condicao: avaliacao.condicao,
    nivelDeInfestacao: avaliacao.infestacao,
    perfilDeInvasoras: avaliacao.perfilDeInvasoras,
    aguada: avaliacao.aguada,
    cerca: avaliacao.cerca,
    condicaoDaCerca: avaliacao.condicaoDaCerca,
  };
}

function pastoDaLinha(linha: LinhaDoPastoDaTela, leitura: LeituraDosPastos): PastoDaTelaDePastagem | undefined {
  const geometria = geometriaDoPasto(linha, leitura.padroes);
  if (geometria === undefined) return undefined;
  const lote = lotesDoPasto(linha.id, leitura.lotes, leitura.padroes.categorias.uaDeReferencia);
  const avaliacao = dadosDaAvaliacao(ultimaAvaliacao(linha.id, leitura.avaliacoes));
  return {
    id: linha.id,
    nome: linha.nome,
    retiro: linha.retiro?.nome ?? 'Sem retiro',
    areaHa: geometria.areaHa,
    areaEfetivaHa: geometria.areaEfetivaHa,
    capim: geometria.capim,
    perfilDeCrescimento: 'sem base',
    lote: lote.nomes.length === 0 ? null : lote.nomes.join(' · '),
    cabecas: lote.cabecas,
    capacidadeUa: geometria.suporteUaHa * geometria.areaEfetivaHa,
    lotacaoUaHa: lotacaoUaHa(geometria.areaEfetivaHa, lote),
    suporteUaHa: geometria.suporteUaHa,
    semPesagem: lote.semPesagem ? 'sim' : 'nao',
    vedadoHaDias: diasDeVedacao(linha.id, leitura.vedacoes, leitura.hojeIso),
    ocupadoHaDias: null,
    cochos: linha.cocho[0]?.count ?? 0,
    ...camposDaAvaliacao(avaliacao),
    poligono: pontosDaGeometria(linha.geometria),
  };
}

export function pastosDaTela(leitura: LeituraDosPastos): ReadonlyArray<PastoDaTelaDePastagem> {
  return leitura.pastos.flatMap((linha) => {
    const pasto = pastoDaLinha(linha, leitura);
    return pasto === undefined ? [] : [pasto];
  });
}
