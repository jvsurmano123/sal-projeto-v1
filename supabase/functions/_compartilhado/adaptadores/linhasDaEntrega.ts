import type {
  CategoriaNoPan,
  CelulaNaEntrega,
  EpocaNoPlanejamento,
  FaixaDaLotacao,
  FazendaNaLotacao,
  LotacaoNaEntrega,
  OrigemDoPeso,
  PanNaEntrega,
  PastoNaEntrega,
  PlanejamentoNaEntrega,
} from '@central/aplicacao';
import type { Database } from '@central/contratos';
import { criarDiaDaFazenda, ErroInterno, type CalculoDoPan, type Epoca, type VersaoDoPan } from '@central/dominio';

type Tabelas = Database['central']['Tables'];
export type LinhaDoResultadoDaLotacao = Omit<
  Tabelas['carga_suporte_resultado']['Row'],
  'id' | 'fazenda_id' | 'documento_versao_id'
>;
export type LinhaDaRecomendacao = Pick<Tabelas['carga_suporte_recomendacao']['Row'], 'pasto_id' | 'texto'>;
export type LinhaDoResultadoDoPlanejamento = Omit<
  Tabelas['planejamento_alimentar_resultado']['Row'],
  'id' | 'fazenda_id' | 'documento_versao_id'
>;
export type LinhaDoLoteDoPlanejamento = Pick<
  Tabelas['planejamento_alimentar_lote']['Row'],
  'lote_id' | 'curva_ganho_id' | 'peso_saida_kg'
>;
export type PastoComRetiro = { readonly nome: string; readonly retiro: string };

function umDe<T extends string>(valores: ReadonlyArray<T>, valor: string | null, oQue: string): T {
  const achado = valores.find((conhecido) => conhecido === valor);
  if (achado === undefined) throw new ErroInterno(`versão publicada com ${oQue} fora do formato`);
  return achado;
}

function talvez<T extends string>(valores: ReadonlyArray<T>, valor: string | null, oQue: string): T | null {
  return valor === null ? null : umDe(valores, valor, oQue);
}

const ORIGENS: ReadonlyArray<OrigemDoPeso> = ['pesagem', 'estimado'];
const FAIXAS: ReadonlyArray<FaixaDaLotacao> = ['dentro_do_suporte', 'atencao', 'acima_do_suporte'];
const EPOCAS: ReadonlyArray<Epoca> = ['aguas', 'seca'];
const SITUACOES: ReadonlyArray<PastoNaEntrega['situacao']> = ['vazio', 'ocupado', 'vedado'];

function exigir<T>(valor: T | null, oQue: string): T {
  if (valor === null) throw new ErroInterno(`resultado da fazenda sem ${oQue}`);
  return valor;
}

function fazendaDaLinha(linha: LinhaDoResultadoDaLotacao): FazendaNaLotacao {
  return {
    areaEfetivaHa: linha.area_efetiva_ha,
    cabecas: exigir(linha.cabecas, 'cabeças'),
    origemDoPeso: umDe(ORIGENS, linha.origem_peso, 'origem do peso'),
    cargaKgPvHa: exigir(linha.carga_kg_pv_ha, 'carga'),
    suporteKgPvHa: exigir(linha.suporte_kg_pv_ha, 'suporte'),
    relacaoCargaSuporte: linha.relacao_carga_suporte,
    faixa: umDe(FAIXAS, linha.classificacao, 'faixa'),
  };
}

function pastoDaLinha(
  linha: LinhaDoResultadoDaLotacao,
  pasto: PastoComRetiro,
  recomendacao: string | null,
): PastoNaEntrega {
  return {
    nome: pasto.nome,
    retiro: pasto.retiro,
    situacao: umDe(SITUACOES, linha.situacao, 'situação do pasto'),
    areaEfetivaHa: linha.area_efetiva_ha,
    cabecas: linha.cabecas,
    pesoMedioKg: linha.peso_medio_kg,
    origemDoPeso: talvez(ORIGENS, linha.origem_peso, 'origem do peso'),
    cargaKgPvHa: linha.carga_kg_pv_ha,
    suporteKgPvHa: linha.suporte_kg_pv_ha,
    relacaoCargaSuporte: linha.relacao_carga_suporte,
    faixa: talvez(FAIXAS, linha.classificacao, 'faixa'),
    recomendacao,
  };
}

export type LinhasDaLotacao = {
  readonly resultados: ReadonlyArray<LinhaDoResultadoDaLotacao>;
  readonly recomendacoes: ReadonlyArray<LinhaDaRecomendacao>;
  readonly pastos: ReadonlyMap<string, PastoComRetiro>;
};

function pastosDasLinhas({ resultados, recomendacoes, pastos }: LinhasDaLotacao): PastoNaEntrega[] {
  const textos = new Map(recomendacoes.map(({ pasto_id, texto }) => [pasto_id, texto]));
  return resultados.flatMap((linha) => {
    if (linha.pasto_id === null) return [];
    const pasto = pastos.get(linha.pasto_id);
    if (pasto === undefined) throw new ErroInterno('resultado da lotação com pasto desconhecido');
    return [pastoDaLinha(linha, pasto, textos.get(linha.pasto_id) ?? null)];
  });
}

export function lotacaoDasLinhas(linhas: LinhasDaLotacao): LotacaoNaEntrega {
  const [primeira] = linhas.resultados;
  if (primeira === undefined) throw new ErroInterno('lotação publicada sem resultado');
  const dia = criarDiaDaFazenda(primeira.dia_referencia);
  if (!dia.ok) throw new ErroInterno('lotação publicada sem dia de referência');
  const daFazenda = linhas.resultados.find((linha) => linha.pasto_id === null);
  const pastos = pastosDasLinhas(linhas).sort(
    (a, b) => a.retiro.localeCompare(b.retiro) || a.nome.localeCompare(b.nome),
  );
  return {
    tipo: 'carga_suporte',
    epoca: umDe(EPOCAS, primeira.epoca, 'época'),
    diaDeReferencia: dia.valor,
    fazenda: daFazenda === undefined ? null : fazendaDaLinha(daFazenda),
    pastos,
    recomendacaoGeral: linhas.recomendacoes.find(({ pasto_id }) => pasto_id === null)?.texto ?? null,
  };
}

function epocaDaLinha(linha: LinhaDoResultadoDoPlanejamento): EpocaNoPlanejamento {
  const { silagem_deficit_kg_ms: deficit, silagem_toneladas: toneladas, silagem_hectares: hectares } = linha;
  return {
    epoca: umDe(EPOCAS, linha.epoca, 'época'),
    ofertaKgMs: linha.oferta_kg_ms,
    demandaKgMs: linha.demanda_kg_ms,
    saldoKgMs: linha.saldo_kg_ms,
    origemDoPeso: umDe(ORIGENS, linha.origem_peso, 'origem do peso'),
    silagem:
      deficit === null || toneladas === null || hectares === null
        ? null
        : { deficitKgMs: deficit, toneladas, hectares },
  };
}

export type LinhasDoPlanejamento = {
  readonly ano: number;
  readonly resultados: ReadonlyArray<LinhaDoResultadoDoPlanejamento>;
  readonly lotes: ReadonlyArray<LinhaDoLoteDoPlanejamento>;
  readonly nomes: { readonly lotes: ReadonlyMap<string, string>; readonly curvas: ReadonlyMap<string, string> };
  readonly recomendacao: string;
};

export function planejamentoDasLinhas(linhas: LinhasDoPlanejamento): PlanejamentoNaEntrega {
  const { nomes } = linhas;
  const epocas = linhas.resultados.map(epocaDaLinha).sort((a, b) => EPOCAS.indexOf(a.epoca) - EPOCAS.indexOf(b.epoca));
  const lotes = linhas.lotes
    .map((lote) => ({
      nome: nomes.lotes.get(lote.lote_id) ?? lote.lote_id,
      curva: lote.curva_ganho_id === null ? null : (nomes.curvas.get(lote.curva_ganho_id) ?? lote.curva_ganho_id),
      pesoDeSaidaKg: lote.peso_saida_kg,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const recomendacao = linhas.recomendacao.trim() === '' ? null : linhas.recomendacao;
  return { tipo: 'planejamento_alimentar', ano: linhas.ano, epocas, lotes, recomendacao };
}

export type NomesDoPan = {
  readonly suplementos: ReadonlyMap<string, string>;
  readonly categorias: ReadonlyArray<{ readonly codigo: string; readonly nome: string }>;
};

const nomeOuId = (nomes: ReadonlyMap<string, string>, id: string) => nomes.get(id) ?? id;

function celulaNaEntrega(celula: VersaoDoPan['celulas'][number]['celula'], nomes: NomesDoPan): CelulaNaEntrega {
  if (celula.tipo !== 'suplemento') return celula;
  const suplemento = nomeOuId(nomes.suplementos, celula.suplemento);
  return { tipo: 'suplemento', suplemento, gramasPorCabecaDia: celula.consumo };
}

function categoriasDoPan(versao: VersaoDoPan, nomes: NomesDoPan): CategoriaNoPan[] {
  return nomes.categorias.flatMap(({ codigo, nome }) => {
    const meses = versao.celulas
      .filter((celula) => celula.categoria === codigo)
      .map(({ mes, cabecas, celula }) => ({ mes, cabecas, celula: celulaNaEntrega(celula, nomes) }));
    return meses.some(({ cabecas, celula }) => cabecas > 0 || celula.tipo !== 'vazia') ? [{ nome, meses }] : [];
  });
}

const valorOuNulo = (valor: number | { readonly tipo: string }) => (typeof valor === 'number' ? valor : null);

export function panDaVersao(versao: VersaoDoPan, calculo: CalculoDoPan, nomes: NomesDoPan): PanNaEntrega {
  const daVersao = new Map(versao.suplementos.map((suplemento) => [suplemento.suplemento, suplemento]));
  return {
    tipo: 'pan',
    ano: versao.ano,
    categorias: categoriasDoPan(versao, nomes),
    suplementos: calculo.totaisDoAno.map((total) => {
      const guardado = daVersao.get(total.suplemento);
      return {
        nome: nomeOuId(nomes.suplementos, total.suplemento),
        pesoDoSacoKg: guardado === undefined ? null : valorOuNulo(guardado.pesoDoSaco),
        custoPorKg: guardado === undefined ? null : valorOuNulo(guardado.custoPorKg),
        quilos: total.quilos,
        sacos: valorOuNulo(total.sacos),
        custo: valorOuNulo(total.custo),
      };
    }),
    custoDoAno: valorOuNulo(calculo.custoDoAno),
    custoPorCabecaNoAno: valorOuNulo(calculo.custoPorCabecaNoAno),
  };
}
