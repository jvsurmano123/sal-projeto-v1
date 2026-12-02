import {
  criarDiaDaFazenda,
  ErroInterno,
  VERSAO_REGRA_DO_PADRAO_DE_MANEJO,
  type PadraoDeManejoInformado,
  type VersaoPublicada,
} from '@central/dominio';

type ClasseDoTamanho = keyof PadraoDeManejoInformado['tamanhoMaximoDeLote'];

export type LinhaDosParametros = {
  readonly oferta_forragem_aguas: number;
  readonly oferta_forragem_seca: number;
  readonly consumo_pv: number;
  readonly relacao_limite_na_meta: number;
  readonly relacao_limite_atencao: number;
  readonly mes_inicio_aguas: number;
  readonly silagem_materia_seca: number;
  readonly silagem_produtividade_t_ha: number;
};

export type LinhaDoTamanho = { readonly classe: string; readonly maximo_cabecas: number };

export type LinhaDaCurva = {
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

export type LinhaDaVersao = {
  readonly numero: number;
  readonly vigente_desde: string | null;
  readonly parametro_manejo: LinhaDosParametros | null;
  readonly tamanho_maximo_lote: ReadonlyArray<LinhaDoTamanho>;
  readonly curva_ganho: ReadonlyArray<LinhaDaCurva>;
};

export const COLUNAS_DA_VERSAO = `numero, vigente_desde,
  parametro_manejo (oferta_forragem_aguas, oferta_forragem_seca, consumo_pv, relacao_limite_na_meta,
    relacao_limite_atencao, mes_inicio_aguas, silagem_materia_seca, silagem_produtividade_t_ha),
  tamanho_maximo_lote (classe, maximo_cabecas),
  curva_ganho (grupo, ganho_arrobas_ano, peso_saida_kg, ordem, fracao_jan, fracao_fev, fracao_mar, fracao_abr,
    fracao_mai, fracao_jun, fracao_jul, fracao_ago, fracao_set, fracao_out, fracao_nov, fracao_dez)`;

export const COLUNAS_DA_CURVA = `grupo, ganho_arrobas_ano, peso_saida_kg, ordem, fracao_jan, fracao_fev, fracao_mar,
  fracao_abr, fracao_mai, fracao_jun, fracao_jul, fracao_ago, fracao_set, fracao_out, fracao_nov, fracao_dez`;

function parametrosDaLinha(linha: LinhaDosParametros): PadraoDeManejoInformado['parametros'] {
  return {
    ofertaDeForragemNasAguas: linha.oferta_forragem_aguas,
    ofertaDeForragemNaSeca: linha.oferta_forragem_seca,
    consumoDoPesoVivo: linha.consumo_pv,
    faixasDeLotacao: { limiteDoVerde: linha.relacao_limite_na_meta, limiteDoAmarelo: linha.relacao_limite_atencao },
    mesDeInicioDasAguas: linha.mes_inicio_aguas,
    materiaSecaDaSilagem: linha.silagem_materia_seca,
    toneladasDeSilagemPorHectare: linha.silagem_produtividade_t_ha,
  };
}

function maximoDaClasse(linhas: ReadonlyArray<LinhaDoTamanho>, classe: ClasseDoTamanho): number {
  const linha = linhas.find((linhaDoTamanho) => linhaDoTamanho.classe === classe);
  if (linha === undefined) throw new ErroInterno(`padrão de manejo sem o tamanho máximo de lote de ${classe}`);
  return linha.maximo_cabecas;
}

function tamanhoDasLinhas(linhas: ReadonlyArray<LinhaDoTamanho>): PadraoDeManejoInformado['tamanhoMaximoDeLote'] {
  return {
    bezerros: maximoDaClasse(linhas, 'bezerros'),
    garrotes: maximoDaClasse(linhas, 'garrotes'),
    engorda: maximoDaClasse(linhas, 'engorda'),
    bezerras: maximoDaClasse(linhas, 'bezerras'),
    novilhas_vacas: maximoDaClasse(linhas, 'novilhas_vacas'),
  };
}

export function curvaDaLinha(linha: LinhaDaCurva): PadraoDeManejoInformado['curvasDeGanho'][number] {
  return {
    grupo: linha.grupo,
    curva: {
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
    },
  };
}

export function versaoDaLinha(linha: LinhaDaVersao): VersaoPublicada<PadraoDeManejoInformado> {
  const vigenteDesde = criarDiaDaFazenda(linha.vigente_desde ?? '');
  if (!vigenteDesde.ok || linha.parametro_manejo === null) {
    throw new ErroInterno(`versão ${String(linha.numero)} do padrão de manejo publicada sem vigência ou parâmetros`);
  }
  return {
    numero: linha.numero,
    vigenteDesde: vigenteDesde.valor,
    versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DO_PADRAO_DE_MANEJO },
    conteudo: {
      parametros: parametrosDaLinha(linha.parametro_manejo),
      tamanhoMaximoDeLote: tamanhoDasLinhas(linha.tamanho_maximo_lote),
      curvasDeGanho: [...linha.curva_ganho].sort((a, b) => a.ordem - b.ordem).map(curvaDaLinha),
    },
  };
}
