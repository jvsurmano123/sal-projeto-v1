import {
  lerLotacao,
  lerPlanejamentoForrageiro,
  type ConteudoDaLotacao,
  type ConteudoDoPlanejamentoForrageiro,
  type DependenciasDaLotacao,
  type RepositorioDeDocumentos,
  type RepositorioDePlanejamentosForrageiros,
} from '@central/aplicacao';
import { esquemaDaEntradaDaLotacao, esquemaDaEntradaDoPlanejamentoForrageiro } from '@central/contratos';
import { ErroInterno, type Fuso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { lerDocumentoDoNucleo, montarDocumento, temVersao } from './documentoDoNucleo.ts';
import { recusarEscrita } from './recusarEscrita.ts';

export type CalculoDaPastagem = {
  readonly cliente: ClienteSupabase;
  readonly calculo: DependenciasDaLotacao;
  readonly lerFuso: (fazendaId: string) => Promise<Fuso>;
};

export function criarDocumentosDaLotacao({
  cliente,
  calculo,
  lerFuso,
}: CalculoDaPastagem): RepositorioDeDocumentos<ConteudoDaLotacao> {
  const conteudo = async (fazendaId: string, gravada: unknown): Promise<ConteudoDaLotacao> => {
    const entrada = esquemaDaEntradaDaLotacao.safeParse(gravada);
    if (!entrada.success) throw new ErroInterno('entrada da lotação gravada fora do formato');
    const fazenda = { id: fazendaId, fuso: await lerFuso(fazendaId) };
    const lotacao = await lerLotacao(calculo, { fazenda, epoca: entrada.data.epoca });
    if (!lotacao.ok) throw new ErroInterno(`falha ao recalcular a lotação: ${lotacao.erro.codigo}`);
    return { lotacao: lotacao.valor, recomendacao: entrada.data.recomendacao };
  };
  return {
    buscar: async (fazendaId) => {
      const lido = await lerDocumentoDoNucleo(cliente, { fazendaId, tipo: 'carga_suporte', ano: null });
      if (!temVersao(lido)) return undefined;
      const documento = await montarDocumento(lido, {
        daVigente: ({ entrada }) => conteudo(fazendaId, entrada),
        doRascunho: (entrada) => conteudo(fazendaId, entrada),
      });
      return { ...documento, revisao: lido.revisao };
    },
    guardar: recusarEscrita,
  };
}

export function criarDocumentosDoPlanejamento({
  cliente,
  calculo,
  lerFuso,
}: CalculoDaPastagem): RepositorioDePlanejamentosForrageiros {
  const conteudo = async (
    fazendaId: string,
    ano: number,
    gravada: unknown,
  ): Promise<ConteudoDoPlanejamentoForrageiro> => {
    const entrada = esquemaDaEntradaDoPlanejamentoForrageiro.safeParse(gravada);
    if (!entrada.success) throw new ErroInterno('entrada do planejamento forrageiro gravada fora do formato');
    const fazenda = { id: fazendaId, fuso: await lerFuso(fazendaId) };
    const planejamento = await lerPlanejamentoForrageiro(calculo, {
      fazenda,
      ano,
      premissasInformadas: entrada.data.premissas,
    });
    if (!planejamento.ok) throw new ErroInterno(`falha ao recalcular o planejamento: ${planejamento.erro.codigo}`);
    return { planejamento: planejamento.valor, recomendacao: entrada.data.recomendacao };
  };
  return {
    buscar: async (fazendaId, ano) => {
      const lido = await lerDocumentoDoNucleo(cliente, { fazendaId, tipo: 'planejamento_alimentar', ano });
      if (!temVersao(lido)) return undefined;
      const documento = await montarDocumento(lido, {
        daVigente: ({ entrada }) => conteudo(fazendaId, ano, entrada),
        doRascunho: (entrada) => conteudo(fazendaId, ano, entrada),
      });
      return { ...documento, revisao: lido.revisao };
    },
    guardar: recusarEscrita,
  };
}
