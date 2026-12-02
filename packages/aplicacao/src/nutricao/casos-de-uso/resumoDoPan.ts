import {
  calcularPan,
  compararComVersaoAnterior,
  congelarSuplementos,
  ErroInterno,
  sucesso,
  suplementosDasCelulas,
  type CalculoDoPan,
  type DiferencaDoSuplemento,
  type DocumentoDoPan,
  type ErroDoCalculoDoPan,
  type Resultado,
  type VersaoDoPan,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import { abrirPan, type ErroAoAbrirOPan, type PedidoDoPan } from '../documentoDoPan.ts';
import type { LeitorDeNutricao, RepositorioDoPan } from '../portas.ts';
import { lerSuplementosDaVersao, type FormulaInvalida } from '../suplementosDaVersao.ts';

export type ResumoDoPan = {
  readonly conteudo: 'rascunho' | 'versao_vigente';
  readonly calculo: CalculoDoPan;
  readonly versaoAnterior: number | null;
  readonly diferencas: ReadonlyArray<DiferencaDoSuplemento>;
};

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

function diferencasParaAAnterior(
  calculo: CalculoDoPan,
  anterior: ConteudoResumido['anterior'],
): Resultado<Pick<ResumoDoPan, 'versaoAnterior' | 'diferencas'>, ErroDoCalculoDoPan> {
  if (anterior === undefined) {
    return sucesso({ versaoAnterior: null, diferencas: [] });
  }
  const calculoAnterior = calcularPan(anterior.versao);
  if (!calculoAnterior.ok) return calculoAnterior;
  return sucesso({
    versaoAnterior: anterior.numero,
    diferencas: compararComVersaoAnterior(calculo, calculoAnterior.valor),
  });
}

export function criarResumoDoPan(dependencias: DependenciasDoResumoDoPan) {
  async function versaoParaResumir(
    fazendaId: string,
    resumido: ConteudoResumido,
  ): Promise<Resultado<VersaoDoPan, FalhaDeConexao | FormulaInvalida>> {
    if (resumido.tipo === 'versao_vigente') {
      return sucesso(resumido.versao);
    }
    const suplementos = await lerSuplementosDaVersao(
      dependencias.nutricao,
      fazendaId,
      suplementosDasCelulas(resumido.versao),
    );
    return suplementos.ok ? sucesso(congelarSuplementos(resumido.versao, suplementos.valor)) : suplementos;
  }

  return async function resumoDoPan(pedido: PedidoDoPan): Promise<Resultado<ResumoDoPan, ErroDoResumoDoPan>> {
    const documento = await abrirPan(dependencias.pans, pedido, { tipo: 'ver_a_fazenda' });
    if (!documento.ok) return documento;
    const resumido = conteudoResumido(documento.valor);
    const versao = await versaoParaResumir(pedido.fazendaId, resumido);
    if (!versao.ok) return versao;
    const calculo = calcularPan(versao.valor);
    if (!calculo.ok) return calculo;
    const comparacao = diferencasParaAAnterior(calculo.valor, resumido.anterior);
    if (!comparacao.ok) return comparacao;
    return sucesso({ conteudo: resumido.tipo, calculo: calculo.valor, ...comparacao.valor });
  };
}
