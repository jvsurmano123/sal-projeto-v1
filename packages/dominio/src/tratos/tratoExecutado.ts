import type { BaixaDeEstoque } from '../compartilhado/baixaDeEstoque.ts';
import type { DiaDaFazenda } from '../compartilhado/datas.ts';
import type { Fracao } from '../compartilhado/fracao.ts';
import type { Hectares } from '../compartilhado/hectares.ts';
import { marcar, type Marca } from '../compartilhado/marca.ts';
import type { MesDoAno } from '../compartilhado/mesDoAno.ts';
import { criarNumeroMarcado, ehPositivo, type ErroDeNumero } from '../compartilhado/numeroMarcado.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { Quilos } from '../nutricao/quilos.ts';

export const VERSAO_REGRA_DOS_TRATOS = 1;

export type DosePorHectare = Marca<number, 'DosePorHectare'>;

export type ErroDeDosePorHectare = ErroDeNumero<'dose_por_hectare_invalida'>;

export type PastoDaOperacao = { readonly pastoId: string; readonly area: Hectares };

export type OperacaoDoTrato = {
  readonly id: string;
  readonly nome: string;
  readonly insumoId: string;
  readonly dosePorHectare: DosePorHectare;
  readonly mes: MesDoAno;
  readonly pastos: ReadonlyArray<PastoDaOperacao>;
};

export type TratoExecutado = {
  readonly operacaoId: string;
  readonly pastoId: string;
  readonly dia: DiaDaFazenda;
  readonly areaFeita: Hectares;
  readonly quantidade: Quilos;
};

export type TratoInformado = Omit<TratoExecutado, 'operacaoId'>;

export type TratoRegistrado = { readonly trato: TratoExecutado; readonly baixaDeEstoque: BaixaDeEstoque };

export type ErroDoTratoExecutado =
  | { readonly codigo: 'pasto_fora_da_operacao'; readonly operacaoId: string; readonly pastoId: string }
  | {
      readonly codigo: 'area_feita_maior_que_o_pasto';
      readonly pastoId: string;
      readonly areaDoPasto: Hectares;
      readonly areaJaFeita: number;
      readonly areaFeita: Hectares;
    };

export type AreaEQuantidade = { readonly area: number; readonly quantidade: Quilos };

export type PlanejadoExecutado = {
  readonly planejado: AreaEQuantidade;
  readonly executado: AreaEQuantidade;
  readonly fracaoExecutada: Fracao;
};

export type PlanejadoExecutadoDoPasto = { readonly pastoId: string } & PlanejadoExecutado;

export type PlanejadoExecutadoDaOperacao = {
  readonly operacaoId: string;
  readonly pastos: ReadonlyArray<PlanejadoExecutadoDoPasto>;
  readonly total: PlanejadoExecutado;
};

export function criarDosePorHectare(informado: number): Resultado<DosePorHectare, ErroDeDosePorHectare> {
  return criarNumeroMarcado<'DosePorHectare', 'dose_por_hectare_invalida'>(
    informado,
    ehPositivo,
    'dose_por_hectare_invalida',
  );
}

export function quantidadePlanejada(dosePorHectare: DosePorHectare, area: Hectares): Quilos {
  return marcar<number, 'Quilos'>(dosePorHectare * area);
}

export function registrarTratoExecutado(
  operacao: OperacaoDoTrato,
  informado: TratoInformado,
  jaExecutados: ReadonlyArray<TratoExecutado>,
): Resultado<TratoRegistrado, ErroDoTratoExecutado> {
  const { pastoId, areaFeita } = informado;
  const pasto = operacao.pastos.find((daOperacao) => daOperacao.pastoId === pastoId);
  if (pasto === undefined) {
    return falha({ codigo: 'pasto_fora_da_operacao', operacaoId: operacao.id, pastoId });
  }
  const areaJaFeita = somarExecutado(execucoesDoPasto(operacao, pastoId, jaExecutados)).area;
  if (areaJaFeita + areaFeita > pasto.area) {
    return falha({ codigo: 'area_feita_maior_que_o_pasto', pastoId, areaDoPasto: pasto.area, areaJaFeita, areaFeita });
  }
  return sucesso({
    trato: { operacaoId: operacao.id, ...informado },
    baixaDeEstoque: {
      insumoId: operacao.insumoId,
      quantidade: informado.quantidade,
      destino: 'trato',
      dia: informado.dia,
    },
  });
}

export function planejadoExecutadoDaOperacao(
  operacao: OperacaoDoTrato,
  executados: ReadonlyArray<TratoExecutado>,
): PlanejadoExecutadoDaOperacao {
  const pastos = operacao.pastos.map((pasto) => ({
    pastoId: pasto.pastoId,
    ...compararPlanejadoExecutado(
      { area: pasto.area, quantidade: quantidadePlanejada(operacao.dosePorHectare, pasto.area) },
      somarExecutado(execucoesDoPasto(operacao, pasto.pastoId, executados)),
    ),
  }));
  return {
    operacaoId: operacao.id,
    pastos,
    total: compararPlanejadoExecutado(
      somarAreaEQuantidade(pastos.map((pasto) => pasto.planejado)),
      somarAreaEQuantidade(pastos.map((pasto) => pasto.executado)),
    ),
  };
}

function execucoesDoPasto(
  operacao: OperacaoDoTrato,
  pastoId: string,
  executados: ReadonlyArray<TratoExecutado>,
): ReadonlyArray<TratoExecutado> {
  return executados.filter((executado) => executado.operacaoId === operacao.id && executado.pastoId === pastoId);
}

function somarExecutado(executados: ReadonlyArray<TratoExecutado>): AreaEQuantidade {
  return somarAreaEQuantidade(
    executados.map((executado) => ({ area: executado.areaFeita, quantidade: executado.quantidade })),
  );
}

function somarAreaEQuantidade(parcelas: ReadonlyArray<AreaEQuantidade>): AreaEQuantidade {
  return {
    area: parcelas.reduce((soma, parcela) => soma + parcela.area, 0),
    quantidade: marcar<number, 'Quilos'>(parcelas.reduce((soma, parcela) => soma + parcela.quantidade, 0)),
  };
}

function compararPlanejadoExecutado(planejado: AreaEQuantidade, executado: AreaEQuantidade): PlanejadoExecutado {
  return {
    planejado,
    executado,
    fracaoExecutada: marcar<number, 'Fracao'>(Math.min(1, executado.area / planejado.area)),
  };
}
