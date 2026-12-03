import {
  calcularPan,
  celulasAlteradas,
  celulasSemPlano,
  compararComVersaoAnterior,
  congelarSuplementos,
  ErroInterno,
  sucesso,
  suplementosDasCelulas,
  totaisDasCategorias,
  totaisDosMeses,
  totalDoAno,
  type AlteracaoDaCelula,
  type CalculoDoPan,
  type CelulaDaCategoriaNoMes,
  type DiaDaFazenda,
  type DiferencaDoSuplemento,
  type DocumentoDoPan,
  type ErroDoCalculoDoPan,
  type Resultado,
  type TotalDaCategoria,
  type TotalDoMes,
  type TotalSomado,
  type VersaoDoPan,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import { abrirPan, type ErroAoAbrirOPan, type PedidoDoPan } from '../documentoDoPan.ts';
import type { LeitorDeNutricao, RepositorioDoPan } from '../portas.ts';
import { lerSuplementosDaVersao, type FormulaInvalida } from '../suplementosDaVersao.ts';

export type ResumoDoPan = {
  readonly revisao: number;
  readonly conteudo: 'rascunho' | 'versao_vigente';
  readonly versao: VersaoDoPan;
  readonly calculo: CalculoDoPan;
  readonly totaisDosMeses: ReadonlyArray<TotalDoMes>;
  readonly totalDoAno: TotalSomado;
  readonly totaisDasCategorias: ReadonlyArray<TotalDaCategoria>;
  readonly pendencias: ReadonlyArray<CelulaDaCategoriaNoMes>;
  readonly versaoPublicada: number | null;
  readonly versaoAnterior: number | null;
  readonly calculoAnterior: CalculoDoPan | null;
  readonly alteracoes: ReadonlyArray<AlteracaoDaCelula>;
  readonly diferencas: ReadonlyArray<DiferencaDoSuplemento>;
  readonly conteudoAnterior: VersaoDoPan | null;
  readonly historico: ReadonlyArray<VersaoNoHistorico>;
};

export type VersaoNoHistorico = { readonly numero: number; readonly vigenteDesde: DiaDaFazenda };

type Comparacao = Pick<
  ResumoDoPan,
  'versaoAnterior' | 'calculoAnterior' | 'alteracoes' | 'diferencas' | 'conteudoAnterior'
>;

export type ErroDoResumoDoPan = ErroAoAbrirOPan | FormulaInvalida | ErroDoCalculoDoPan;

export type DependenciasDoResumoDoPan = {
  readonly pans: RepositorioDoPan;
  readonly nutricao: LeitorDeNutricao;
};

const PENULTIMA = -2;

type ConteudoResumido = {
  readonly tipo: ResumoDoPan['conteudo'];
  readonly versao: VersaoDoPan;
  readonly anterior: { readonly numero: number; readonly versao: VersaoDoPan } | undefined;
};

function conteudoResumido(documento: DocumentoDoPan): ConteudoResumido {
  const publicadas = documento.versoes.map(({ numero, conteudo }) => ({ numero, versao: conteudo }));
  if (documento.rascunho !== null) {
    return { tipo: 'rascunho', versao: documento.rascunho.conteudo, anterior: publicadas.at(-1) };
  }
  const vigente = publicadas.at(-1);
  if (vigente === undefined) {
    throw new ErroInterno('documento do PAN sem rascunho e sem versão publicada');
  }
  return { tipo: 'versao_vigente', versao: vigente.versao, anterior: publicadas.at(PENULTIMA) };
}

function compararComAAnterior(
  versao: VersaoDoPan,
  calculo: CalculoDoPan,
  anterior: ConteudoResumido['anterior'],
): Resultado<Comparacao, ErroDoCalculoDoPan> {
  if (anterior === undefined) {
    return sucesso({
      versaoAnterior: null,
      calculoAnterior: null,
      alteracoes: [],
      diferencas: [],
      conteudoAnterior: null,
    });
  }
  const calculoAnterior = calcularPan(anterior.versao);
  if (!calculoAnterior.ok) return calculoAnterior;
  return sucesso({
    versaoAnterior: anterior.numero,
    calculoAnterior: calculoAnterior.valor,
    alteracoes: celulasAlteradas(versao, anterior.versao),
    diferencas: compararComVersaoAnterior(calculo, calculoAnterior.valor),
    conteudoAnterior: anterior.versao,
  });
}

function totaisDoResumo(versao: VersaoDoPan, calculo: CalculoDoPan) {
  return {
    versao,
    calculo,
    totaisDosMeses: totaisDosMeses(calculo),
    totalDoAno: totalDoAno(calculo),
    totaisDasCategorias: totaisDasCategorias(versao),
    pendencias: celulasSemPlano(versao),
  };
}

async function versaoParaResumir(
  nutricao: DependenciasDoResumoDoPan['nutricao'],
  fazendaId: string,
  resumido: ConteudoResumido,
): Promise<Resultado<VersaoDoPan, FalhaDeConexao | FormulaInvalida>> {
  if (resumido.tipo === 'versao_vigente') {
    return sucesso(resumido.versao);
  }
  const suplementos = await lerSuplementosDaVersao(nutricao, fazendaId, suplementosDasCelulas(resumido.versao));
  return suplementos.ok ? sucesso(congelarSuplementos(resumido.versao, suplementos.valor)) : suplementos;
}

export function criarResumoDoPan(dependencias: DependenciasDoResumoDoPan) {
  return async function resumoDoPan(pedido: PedidoDoPan): Promise<Resultado<ResumoDoPan, ErroDoResumoDoPan>> {
    const documento = await abrirPan(dependencias.pans, pedido, { tipo: 'ver_a_fazenda' });
    if (!documento.ok) return documento;
    const resumido = conteudoResumido(documento.valor);
    const versao = await versaoParaResumir(dependencias.nutricao, pedido.fazendaId, resumido);
    if (!versao.ok) return versao;
    const calculo = calcularPan(versao.valor);
    if (!calculo.ok) return calculo;
    const comparacao = compararComAAnterior(versao.valor, calculo.valor, resumido.anterior);
    if (!comparacao.ok) return comparacao;
    return sucesso({
      revisao: documento.valor.revisao,
      conteudo: resumido.tipo,
      ...totaisDoResumo(versao.valor, calculo.valor),
      versaoPublicada: documento.valor.versoes.at(-1)?.numero ?? null,
      historico: documento.valor.versoes.map(({ numero, vigenteDesde }) => ({ numero, vigenteDesde })),
      ...comparacao.valor,
    });
  };
}
