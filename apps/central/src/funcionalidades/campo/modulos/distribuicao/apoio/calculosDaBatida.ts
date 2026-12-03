import {
  formulaVigente,
  quilosDaBatida,
  type FatoDoCampo,
  type FormulaDoCampo,
  type PacoteDoCampo,
  type SuplementoDoCampo,
} from '@central/dominio';
import { lerQuantidade } from './numeros.ts';

export type ExtraDaBatida = { readonly insumoId: string; readonly quilos: string };

export type ValoresDaBatida = {
  readonly sacosTexto: string;
  readonly extras: ReadonlyArray<ExtraDaBatida>;
  readonly observacao: string;
};

export type OpcaoDeBatida = { readonly suplemento: SuplementoDoCampo; readonly formula: FormulaDoCampo };

export type LinhaDaBatida = {
  readonly chave: string;
  readonly insumoId: string;
  readonly nome: string;
  readonly saldo: number;
  readonly quilos: number;
  readonly insuficiente: boolean;
};

export type ResumoDaBatida = {
  readonly sacos: number | null;
  readonly linhas: ReadonlyArray<LinhaDaBatida>;
  readonly faltando: ReadonlyArray<string>;
  readonly total: number;
  readonly formulaNova: boolean;
  readonly oQueFalta: string | undefined;
};

const GRAMAS_POR_QUILO = 1000;

function emGramas(quilos: number): number {
  return Math.round(quilos * GRAMAS_POR_QUILO);
}

export function opcoesDeBatida(pacote: PacoteDoCampo, dia: string): ReadonlyArray<OpcaoDeBatida> {
  return pacote.suplementos.flatMap((suplemento) => {
    const formula = formulaVigente(pacote, suplemento.id, dia);
    return formula === undefined ? [] : [{ suplemento, formula }];
  });
}

export function extrasEmQuilos(extras: ReadonlyArray<ExtraDaBatida>) {
  return extras.map(({ insumoId, quilos }) => ({ insumoId, quilos: Math.max(0, lerQuantidade(quilos) ?? 0) }));
}

function sacosValidos(texto: string): number | null {
  const lido = lerQuantidade(texto);
  return lido !== null && Number.isInteger(lido) && lido > 0 ? lido : null;
}

function linhasDaBatida(
  pacote: PacoteDoCampo,
  { suplemento, formula }: OpcaoDeBatida,
  { sacos, extras }: { readonly sacos: number | null; readonly extras: ValoresDaBatida['extras'] },
) {
  const daFormula =
    sacos === null || suplemento.pesoDoSacoKg === null ? [] : quilosDaBatida(formula, suplemento.pesoDoSacoKg, sacos);
  const usos = [
    ...daFormula.map((linha) => ({ ...linha, origem: 'formula' })),
    ...extrasEmQuilos(extras).map((linha) => ({ ...linha, origem: 'extra' })),
  ];
  const totalDoInsumo = (insumoId: string) =>
    usos.filter((uso) => uso.insumoId === insumoId).reduce((soma, uso) => soma + emGramas(uso.quilos), 0);
  return usos.map(({ insumoId, quilos, origem }, indice): LinhaDaBatida => {
    const insumo = pacote.insumos.find(({ id }) => id === insumoId);
    const saldo = insumo?.quilos ?? 0;
    return {
      chave: `${origem}-${String(indice)}`,
      insumoId,
      nome: insumo?.nome ?? 'Insumo',
      saldo,
      quilos,
      insuficiente: totalDoInsumo(insumoId) > emGramas(saldo),
    };
  });
}

function faltaNaBatida({ suplemento }: OpcaoDeBatida, sacos: number | null, faltando: ReadonlyArray<string>) {
  if (suplemento.pesoDoSacoKg === null) return 'Falta o peso do saco do suplemento';
  if (sacos === null) return 'Informe quantos sacos vai fabricar';
  return faltando.length > 0 ? `Falta ${faltando.join(', ')} para fabricar` : undefined;
}

export function resumoDaBatida(pacote: PacoteDoCampo, opcao: OpcaoDeBatida, valores: ValoresDaBatida): ResumoDaBatida {
  const sacos = sacosValidos(valores.sacosTexto);
  const linhas = linhasDaBatida(pacote, opcao, { sacos, extras: valores.extras });
  const faltando = [...new Set(linhas.filter(({ insuficiente }) => insuficiente).map(({ nome }) => nome))];
  const { formula } = opcao;
  return {
    sacos,
    linhas,
    faltando,
    total: linhas.reduce((soma, { quilos }) => soma + quilos, 0),
    formulaNova: formula.numero > 1 && !pacote.camadas.some(({ formulaVersaoId }) => formulaVersaoId === formula.id),
    oQueFalta: faltaNaBatida(opcao, sacos, faltando),
  };
}

export function fatoDaBatida(
  { suplemento, formula }: OpcaoDeBatida,
  sacos: number,
  valores: ValoresDaBatida,
): FatoDoCampo {
  const observacao = valores.observacao.trim();
  return {
    tipo: 'batida',
    payload: {
      suplementoId: suplemento.id,
      formulaVersaoId: formula.id,
      sacos,
      extras: extrasEmQuilos(valores.extras).filter(({ quilos }) => quilos > 0),
      observacao: observacao === '' ? null : observacao,
    },
  };
}
