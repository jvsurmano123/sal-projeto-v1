import {
  areaVigenteDoPasto,
  criarDiaDaFazenda,
  criarFracao,
  criarHectares,
  criarVedacao,
  falha,
  sucesso,
  type AjusteLocalDoPasto,
  type Hectares,
  type Resultado,
} from '@central/dominio';
import type { ParametrosDoPastoNaFazenda, PastoDaFazenda, VedacaoNaLotacao } from '@central/aplicacao';
import { converterTodas, LINHA_INVALIDA, type LinhaInvalida } from './respostaDaLeitura';

export const COLUNAS_DO_PASTO = 'id, nome, retiro_id, area_oficial_ha, area_calculada_ha, vale_a_calculada';

export type LinhaDoPasto = {
  readonly id: string;
  readonly nome: string;
  readonly retiro_id: string;
  readonly area_oficial_ha: number | null;
  readonly area_calculada_ha: number | null;
  readonly vale_a_calculada: boolean;
};

export const COLUNAS_DO_PARAMETRO_DO_PASTO = `pasto_id, aee_fracao, producao_potencial_kg_ms_ha, diferimento_kg_ms_ha,
  oferta_forragem_aguas, oferta_forragem_seca, justificativa, forrageira (codigo)`;

export type LinhaDoParametroDoPasto = {
  readonly pasto_id: string;
  readonly aee_fracao: number;
  readonly producao_potencial_kg_ms_ha: number | null;
  readonly diferimento_kg_ms_ha: number | null;
  readonly oferta_forragem_aguas: number | null;
  readonly oferta_forragem_seca: number | null;
  readonly justificativa: string | null;
  readonly forrageira: { readonly codigo: string } | null;
};

export const COLUNAS_DA_VEDACAO = 'pasto_id, inicio, fim';

export type LinhaDaVedacao = { readonly pasto_id: string; readonly inicio: string; readonly fim: string };

const PRODUCAO_EFETIVA_SEM_DESCONTO = 1;

type ValoresDoAjusteDoPasto = AjusteLocalDoPasto['valores'];

type AreaDaLinha = { readonly ok: true; readonly valor: Hectares | null } | { readonly ok: false };

function hectaresOuInvalido(valor: number | null): Hectares | null | 'invalido' {
  if (valor === null) return null;
  const area = criarHectares(valor);
  return area.ok ? area.valor : 'invalido';
}

function areaDaLinha(linha: LinhaDoPasto): AreaDaLinha {
  const oficial = hectaresOuInvalido(linha.area_oficial_ha);
  if (oficial === 'invalido') return { ok: false };
  const calculada = hectaresOuInvalido(linha.area_calculada_ha);
  if (calculada === 'invalido') return { ok: false };
  return {
    ok: true,
    valor: areaVigenteDoPasto({
      areaOficial: oficial,
      areaCalculada: calculada,
      valeACalculada: linha.vale_a_calculada,
    }),
  };
}

function pastoDaLinha(linha: LinhaDoPasto): Resultado<ReadonlyArray<PastoDaFazenda>, LinhaInvalida> {
  const area = areaDaLinha(linha);
  if (!area.ok) return falha(LINHA_INVALIDA);
  if (area.valor === null) return sucesso([]);
  const oficial = hectaresOuInvalido(linha.area_oficial_ha);
  const calculada = hectaresOuInvalido(linha.area_calculada_ha);
  return sucesso([
    {
      pastoId: linha.id,
      nome: linha.nome,
      retiroId: linha.retiro_id,
      areaFormada: area.valor,
      areaOficial: oficial === 'invalido' ? null : oficial,
      areaCalculada: calculada === 'invalido' ? null : calculada,
      valeACalculada: linha.vale_a_calculada,
    },
  ]);
}

export function pastosDasLinhas(
  linhas: ReadonlyArray<LinhaDoPasto>,
): Resultado<ReadonlyArray<PastoDaFazenda>, LinhaInvalida> {
  const convertidos = converterTodas(linhas, pastoDaLinha);
  return convertidos.ok ? sucesso(convertidos.valor.flat()) : convertidos;
}

function valoresDoAjuste(linha: LinhaDoParametroDoPasto): ValoresDoAjusteDoPasto {
  const valores: { -readonly [C in keyof ValoresDoAjusteDoPasto]: ValoresDoAjusteDoPasto[C] } = {};
  if (linha.producao_potencial_kg_ms_ha !== null) valores.producaoPotencial = linha.producao_potencial_kg_ms_ha;
  if (linha.diferimento_kg_ms_ha !== null) valores.diferimento = linha.diferimento_kg_ms_ha;
  if (linha.oferta_forragem_aguas !== null) valores.ofertaDeForragemNasAguas = linha.oferta_forragem_aguas;
  if (linha.oferta_forragem_seca !== null) valores.ofertaDeForragemNaSeca = linha.oferta_forragem_seca;
  return valores;
}

function ajusteDaLinha(linha: LinhaDoParametroDoPasto): AjusteLocalDoPasto | undefined {
  const valores = valoresDoAjuste(linha);
  if (linha.justificativa === null || Object.keys(valores).length === 0) {
    return undefined;
  }
  return { justificativa: linha.justificativa, valores };
}

export function parametrosDoPastoDaLinha(
  linha: LinhaDoParametroDoPasto,
): Resultado<ParametrosDoPastoNaFazenda, LinhaInvalida> {
  const areaEfetiva = criarFracao(linha.aee_fracao);
  const producaoEfetiva = criarFracao(PRODUCAO_EFETIVA_SEM_DESCONTO);
  if (!areaEfetiva.ok || !producaoEfetiva.ok || linha.forrageira === null) {
    return falha(LINHA_INVALIDA);
  }
  const comum = {
    pastoId: linha.pasto_id,
    forrageiraId: linha.forrageira.codigo,
    fracaoDeAreaEfetiva: areaEfetiva.valor,
    fracaoDeProducaoEfetiva: producaoEfetiva.valor,
  };
  const ajuste = ajusteDaLinha(linha);
  return sucesso(ajuste === undefined ? comum : { ...comum, ajuste });
}

export function vedacaoDaLinha(linha: LinhaDaVedacao): Resultado<VedacaoNaLotacao, LinhaInvalida> {
  const inicio = criarDiaDaFazenda(linha.inicio);
  const fim = criarDiaDaFazenda(linha.fim);
  if (!inicio.ok || !fim.ok) {
    return falha(LINHA_INVALIDA);
  }
  const vedacao = criarVedacao({ inicio: inicio.valor, fim: fim.valor });
  return vedacao.ok ? sucesso({ pastoId: linha.pasto_id, vedacao: vedacao.valor }) : falha(LINHA_INVALIDA);
}
