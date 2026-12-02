import {
  criarParametrosDaForrageira,
  criarParametrosDeManejo,
  criarTabelaDeUaDeReferencia,
  criarTamanhoMaximoDeLote,
  falha,
  sucesso,
  type AjusteLocalDaFazenda,
  type CurvaDeGanhoDoGrupo,
  type ClasseDeTamanhoDeLote,
  type ParametrosDaForrageira,
  type ParametrosDeManejo,
  type Resultado,
  type TabelaDeUaDeReferencia,
  type TamanhoMaximoDeLote,
  type TipoDePadrao,
  type UaDeReferenciaInformada,
  validarCurvaDeGanho,
} from '@central/dominio';
import { converterTodas, LINHA_INVALIDA, type LinhaInvalida } from './respostaDaLeitura';

export const COLUNAS_DA_VERSAO_DO_PADRAO = 'id, tipo, numero';

export type LinhaDaVersaoDoPadrao = { readonly id: string; readonly tipo: string; readonly numero: number };

export type VersaoVigenteDoPadrao = { readonly id: string; readonly numero: number };

export type VersoesVigentesDosPadroes = Readonly<Record<TipoDePadrao, VersaoVigenteDoPadrao>>;

export const COLUNAS_DA_FORRAGEIRA = `codigo, producao_potencial_kg_ms_ha, diferimento_kg_ms_ha, densidade_kg_ms_cm,
  dias_safra, altura_entrada_cm, altura_saida_cm`;

export type LinhaDaForrageira = {
  readonly codigo: string;
  readonly producao_potencial_kg_ms_ha: number;
  readonly diferimento_kg_ms_ha: number;
  readonly densidade_kg_ms_cm: number;
  readonly dias_safra: number;
  readonly altura_entrada_cm: number | null;
  readonly altura_saida_cm: number | null;
};

export const COLUNAS_DO_MANEJO = `oferta_forragem_aguas, oferta_forragem_seca, consumo_pv, relacao_limite_na_meta,
  relacao_limite_atencao, mes_inicio_aguas, silagem_materia_seca, silagem_produtividade_t_ha`;

export type LinhaDoManejo = {
  readonly oferta_forragem_aguas: number;
  readonly oferta_forragem_seca: number;
  readonly consumo_pv: number;
  readonly relacao_limite_na_meta: number;
  readonly relacao_limite_atencao: number;
  readonly mes_inicio_aguas: number;
  readonly silagem_materia_seca: number;
  readonly silagem_produtividade_t_ha: number;
};

export const COLUNAS_DO_TAMANHO_MAXIMO = 'classe, maximo_cabecas';

export type LinhaDoTamanhoMaximo = { readonly classe: string; readonly maximo_cabecas: number };

export const COLUNAS_DA_CURVA_DE_GANHO = `grupo, ganho_arrobas_ano, peso_saida_kg, ordem, fracao_jan, fracao_fev,
  fracao_mar, fracao_abr, fracao_mai, fracao_jun, fracao_jul, fracao_ago, fracao_set, fracao_out, fracao_nov, fracao_dez`;

export type LinhaDaCurvaDeGanho = {
  readonly grupo: string;
  readonly ganho_arrobas_ano: number;
  readonly peso_saida_kg: number;
  readonly ordem: number;
  readonly fracao_jan: number;
  readonly fracao_fev: number;
  readonly fracao_mar: number;
  readonly fracao_abr: number;
  readonly fracao_mai: number;
  readonly fracao_jun: number;
  readonly fracao_jul: number;
  readonly fracao_ago: number;
  readonly fracao_set: number;
  readonly fracao_out: number;
  readonly fracao_nov: number;
  readonly fracao_dez: number;
};

export const COLUNAS_DA_CATEGORIA = 'codigo, ua_referencia';

export type LinhaDaCategoria = { readonly codigo: string; readonly ua_referencia: number | null };

export const COLUNAS_DO_AJUSTE_DA_FAZENDA = 'chave, valor, justificativa';

export type LinhaDoAjusteDaFazenda = { readonly chave: string; readonly valor: number; readonly justificativa: string };

type CampoDoAjusteDaFazenda = keyof AjusteLocalDaFazenda['valores'];

const CAMPO_DA_CHAVE: Readonly<Record<string, CampoDoAjusteDaFazenda>> = {
  oferta_forragem_aguas: 'ofertaDeForragemNasAguas',
  oferta_forragem_seca: 'ofertaDeForragemNaSeca',
  consumo_pv: 'consumoDoPesoVivo',
  mes_inicio_aguas: 'mesDeInicioDasAguas',
};

function vigenteDoTipo(
  linhas: ReadonlyArray<LinhaDaVersaoDoPadrao>,
  tipo: TipoDePadrao,
): VersaoVigenteDoPadrao | undefined {
  const doTipo = linhas.filter((linha) => linha.tipo === tipo);
  const [maior] = [...doTipo].sort((a, b) => b.numero - a.numero);
  return maior === undefined ? undefined : { id: maior.id, numero: maior.numero };
}

export function versoesVigentesDasLinhas(
  linhas: ReadonlyArray<LinhaDaVersaoDoPadrao>,
): Resultado<VersoesVigentesDosPadroes, LinhaInvalida> {
  const categorias = vigenteDoTipo(linhas, 'categorias');
  const forrageiras = vigenteDoTipo(linhas, 'forrageiras');
  const manejo = vigenteDoTipo(linhas, 'parametros_manejo');
  if (categorias === undefined || forrageiras === undefined || manejo === undefined) {
    return falha(LINHA_INVALIDA);
  }
  return sucesso({ categorias, forrageiras, parametros_manejo: manejo });
}

function forrageiraDaLinha(
  linha: LinhaDaForrageira,
): Resultado<readonly [string, ParametrosDaForrageira], LinhaInvalida> {
  const { altura_entrada_cm: entradaEmCm, altura_saida_cm: saidaEmCm } = linha;
  const parametros = criarParametrosDaForrageira({
    producaoPotencial: linha.producao_potencial_kg_ms_ha,
    diferimento: linha.diferimento_kg_ms_ha,
    densidadeEmKgMsPorCm: linha.densidade_kg_ms_cm,
    diasDeSafra: linha.dias_safra,
    alturas: entradaEmCm === null || saidaEmCm === null ? 'sem_altura' : { entradaEmCm, saidaEmCm },
  });
  return parametros.ok ? sucesso([linha.codigo, parametros.valor]) : falha(LINHA_INVALIDA);
}

export function forrageirasDasLinhas(
  linhas: ReadonlyArray<LinhaDaForrageira>,
): Resultado<ReadonlyMap<string, ParametrosDaForrageira>, LinhaInvalida> {
  const convertidas = converterTodas(linhas, forrageiraDaLinha);
  return convertidas.ok ? sucesso(new Map(convertidas.valor)) : convertidas;
}

export function manejoDaLinha(linha: LinhaDoManejo): Resultado<ParametrosDeManejo, LinhaInvalida> {
  const manejo = criarParametrosDeManejo({
    ofertaDeForragemNasAguas: linha.oferta_forragem_aguas,
    ofertaDeForragemNaSeca: linha.oferta_forragem_seca,
    consumoDoPesoVivo: linha.consumo_pv,
    faixasDeLotacao: { limiteDoVerde: linha.relacao_limite_na_meta, limiteDoAmarelo: linha.relacao_limite_atencao },
    mesDeInicioDasAguas: linha.mes_inicio_aguas,
    materiaSecaDaSilagem: linha.silagem_materia_seca,
    toneladasDeSilagemPorHectare: linha.silagem_produtividade_t_ha,
  });
  return manejo.ok ? manejo : falha(LINHA_INVALIDA);
}

export function tamanhoMaximoDasLinhas(
  linhas: ReadonlyArray<LinhaDoTamanhoMaximo>,
): Resultado<TamanhoMaximoDeLote, LinhaInvalida> {
  const maximo = (classe: ClasseDeTamanhoDeLote) =>
    linhas.find((linha) => linha.classe === classe)?.maximo_cabecas ?? Number.NaN;
  const tamanho = criarTamanhoMaximoDeLote({
    bezerros: maximo('bezerros'),
    garrotes: maximo('garrotes'),
    engorda: maximo('engorda'),
    bezerras: maximo('bezerras'),
    novilhas_vacas: maximo('novilhas_vacas'),
  });
  return tamanho.ok ? tamanho : falha(LINHA_INVALIDA);
}

function curvaDeGanhoDaLinha(linha: LinhaDaCurvaDeGanho): Resultado<CurvaDeGanhoDoGrupo, LinhaInvalida> {
  const curva = validarCurvaDeGanho({
    ganhoAnualPorCabeca: linha.ganho_arrobas_ano,
    pesoDeSaidaEmQuilos: linha.peso_saida_kg,
    distribuicaoMensal: [
      linha.fracao_jan,
      linha.fracao_fev,
      linha.fracao_mar,
      linha.fracao_abr,
      linha.fracao_mai,
      linha.fracao_jun,
      linha.fracao_jul,
      linha.fracao_ago,
      linha.fracao_set,
      linha.fracao_out,
      linha.fracao_nov,
      linha.fracao_dez,
    ],
  });
  return curva.ok ? sucesso({ grupo: linha.grupo, curva: curva.valor }) : falha(LINHA_INVALIDA);
}

export function curvasDeGanhoDasLinhas(
  linhas: ReadonlyArray<LinhaDaCurvaDeGanho>,
): Resultado<ReadonlyArray<CurvaDeGanhoDoGrupo>, LinhaInvalida> {
  return converterTodas(
    [...linhas].sort((a, b) => a.ordem - b.ordem),
    curvaDeGanhoDaLinha,
  );
}

function uaDasLinhas(linhas: ReadonlyArray<LinhaDaCategoria>): UaDeReferenciaInformada {
  const ua = (codigo: keyof UaDeReferenciaInformada) =>
    linhas.find((linha) => linha.codigo === codigo)?.ua_referencia ?? Number.NaN;
  return {
    bezerro_mamando: ua('bezerro_mamando'),
    bezerra_mamando: ua('bezerra_mamando'),
    bezerro_desmamado: ua('bezerro_desmamado'),
    bezerra_desmamada: ua('bezerra_desmamada'),
    garrote: ua('garrote'),
    tourinho: ua('tourinho'),
    novilha: ua('novilha'),
    boi_magro: ua('boi_magro'),
    novilha_erada: ua('novilha_erada'),
    boi_terminacao: ua('boi_terminacao'),
    vaca_solteira: ua('vaca_solteira'),
    vaca_prenhe: ua('vaca_prenhe'),
    vaca_com_cria: ua('vaca_com_cria'),
    primipara: ua('primipara'),
    vaca_descarte: ua('vaca_descarte'),
    touro: ua('touro'),
    touro_descarte: ua('touro_descarte'),
    rufiao: ua('rufiao'),
  };
}

export function uaDeReferenciaDasLinhas(
  linhas: ReadonlyArray<LinhaDaCategoria>,
): Resultado<TabelaDeUaDeReferencia, LinhaInvalida> {
  const tabela = criarTabelaDeUaDeReferencia(uaDasLinhas(linhas));
  return tabela.ok ? tabela : falha(LINHA_INVALIDA);
}

export function ajusteDaFazendaDasLinhas(
  linhas: ReadonlyArray<LinhaDoAjusteDaFazenda>,
): Resultado<AjusteLocalDaFazenda | undefined, LinhaInvalida> {
  const [primeira] = linhas;
  if (primeira === undefined) {
    return sucesso(undefined);
  }
  const valores: { -readonly [C in CampoDoAjusteDaFazenda]?: number } = {};
  for (const linha of linhas) {
    const campo = CAMPO_DA_CHAVE[linha.chave];
    if (campo === undefined) {
      return falha(LINHA_INVALIDA);
    }
    valores[campo] = linha.valor;
  }
  return sucesso({ justificativa: primeira.justificativa, valores });
}
