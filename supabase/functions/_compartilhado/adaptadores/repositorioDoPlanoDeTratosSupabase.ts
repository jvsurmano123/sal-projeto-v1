import type { RepositorioDoPlanoDeTratos } from '@central/aplicacao';
import { esquemaDaEntradaDosTratos, type Json } from '@central/contratos';
import { ErroInterno, type PlanoDeTratosInformado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import {
  lerDocumentoDoNucleo,
  montarDocumento,
  temVersao,
  type ChaveDoDocumento,
  type VersaoLida,
} from './documentoDoNucleoSupabase.ts';
import { criarGravacaoDoDocumento } from './gravacaoDoDocumentoSupabase.ts';

const COLUNAS_DA_OPERACAO = `id, nome, insumo_id, dose_kg_ha, mes,
  trato_operacao_pasto!trato_operacao_pasto_operacao_id_fk (pasto_id, area_ha)`;

export type LinhaDaOperacaoDoTrato = {
  readonly id: string;
  readonly nome: string;
  readonly insumo_id: string;
  readonly dose_kg_ha: number;
  readonly mes: number;
  readonly trato_operacao_pasto: ReadonlyArray<{ readonly pasto_id: string; readonly area_ha: number }>;
};

export function planoDeTratosDaEntrada(entrada: unknown): PlanoDeTratosInformado {
  const lida = esquemaDaEntradaDosTratos.safeParse(entrada);
  if (!lida.success) throw new ErroInterno('plano de tratos gravado fora do formato');
  return lida.data;
}

export function planoDeTratosDasLinhas(linhas: ReadonlyArray<LinhaDaOperacaoDoTrato>): PlanoDeTratosInformado {
  return planoDeTratosDaEntrada({
    operacoes: linhas.map((linha) => ({
      id: linha.id,
      nome: linha.nome,
      insumoId: linha.insumo_id,
      doseKgHa: linha.dose_kg_ha,
      mes: linha.mes,
      pastos: linha.trato_operacao_pasto.map(({ pasto_id, area_ha }) => ({ pastoId: pasto_id, areaHa: area_ha })),
    })),
  });
}

export function planoDeTratosParaOBanco({ operacoes }: PlanoDeTratosInformado): Json {
  return {
    operacoes: operacoes.map((operacao) => ({
      ...operacao,
      pastos: operacao.pastos.map((pasto) => ({ ...pasto })),
    })),
  };
}

async function lerPlanoDaVersao(cliente: ClienteDoServidor, { cabecalho, entrada }: VersaoLida) {
  if (entrada !== null) return planoDeTratosDaEntrada(entrada);
  const lido = await cliente
    .from('trato_operacao')
    .select(COLUNAS_DA_OPERACAO)
    .eq('documento_versao_id', cabecalho.id)
    .order('mes')
    .order('nome');
  if (lido.error !== null) throw new ErroInterno(`falha ao ler o plano de tratos: ${lido.error.code}`);
  return planoDeTratosDasLinhas(lido.data);
}

const PARA_O_BANCO = { entrada: planoDeTratosParaOBanco, conteudo: planoDeTratosParaOBanco };

export function criarRepositorioDoPlanoDeTratosSupabase(
  cliente: ClienteDoServidor,
  autorId: string,
): RepositorioDoPlanoDeTratos {
  const chaveDo = (fazendaId: string, ano: number): ChaveDoDocumento => ({ fazendaId, tipo: 'tratos', ano });
  const gravar = criarGravacaoDoDocumento(cliente, autorId, PARA_O_BANCO);
  return {
    buscar: async (fazendaId, ano) => {
      const lido = await lerDocumentoDoNucleo(cliente, chaveDo(fazendaId, ano));
      if (!temVersao(lido)) return undefined;
      const documento = await montarDocumento(lido, {
        daVigente: (versao) => lerPlanoDaVersao(cliente, versao),
        doRascunho: (entrada) => Promise.resolve(planoDeTratosDaEntrada(entrada)),
      });
      return { ...documento, revisao: lido.revisao };
    },
    guardar: (fazendaId, ano, gravacao) => gravar(chaveDo(fazendaId, ano), gravacao),
  };
}
