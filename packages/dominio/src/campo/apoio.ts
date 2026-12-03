import { falha, sucesso, type Falha, type Resultado } from '../compartilhado/resultado.ts';
import type { CodigoDoErroDoCampo, ErroDoCampo, LinhaQueSai } from './lancamento.ts';
import type { InsumoDoCampo, LinhaDoLote, LoteDoCampo, PacoteDoCampo } from './pacoteDoCampo.ts';

export type AplicacaoNoPacote = Resultado<PacoteDoCampo, ErroDoCampo>;

export type ContextoDoFato = { readonly id: string; readonly dia: string; readonly hoje: string };

const GRAMAS_POR_QUILO = 1000;
const DIGITOS_DO_SUFIXO = 4;
const BASE_HEXADECIMAL = 16;
const LIMITE_DO_SUFIXO = 65_536;

export function recusar(codigo: CodigoDoErroDoCampo, campo?: string, limite?: number): Falha<ErroDoCampo> {
  return falha({ codigo, ...(campo === undefined ? {} : { campo }), ...(limite === undefined ? {} : { limite }) });
}

export function emGramas(quilos: number): number {
  return Math.round(quilos * GRAMAS_POR_QUILO);
}

export function somarQuilosDoCampo(saldo: number, diferenca: number): number {
  return (emGramas(saldo) + emGramas(diferenca)) / GRAMAS_POR_QUILO;
}

export function ehCabecas(informado: number): boolean {
  return Number.isInteger(informado) && informado > 0;
}

export function idDerivado(base: string, posicao: number): string {
  const inicio = base.slice(0, -DIGITOS_DO_SUFIXO);
  const final = Number.parseInt(base.slice(-DIGITOS_DO_SUFIXO), BASE_HEXADECIMAL);
  const novo = (final + posicao) % LIMITE_DO_SUFIXO;
  return inicio + novo.toString(BASE_HEXADECIMAL).padStart(DIGITOS_DO_SUFIXO, '0');
}

export function acharLote(pacote: PacoteDoCampo, loteId: string): LoteDoCampo | undefined {
  return pacote.lotes.find((lote) => lote.id === loteId && lote.ativo);
}

export function cabecasDoLote(lote: LoteDoCampo): number {
  return lote.composicao.reduce((soma, linha) => soma + linha.cabecas, 0);
}

export function trocarLote(pacote: PacoteDoCampo, lote: LoteDoCampo): PacoteDoCampo {
  return { ...pacote, lotes: pacote.lotes.map((atual) => (atual.id === lote.id ? lote : atual)) };
}

export function juntarLinhas(
  linhas: ReadonlyArray<LinhaDoLote>,
  novas: ReadonlyArray<LinhaDoLote>,
): ReadonlyArray<LinhaDoLote> {
  return novas.reduce((acumulado, nova) => juntarLinha(acumulado, nova), linhas);
}

function ehMesmaLinha(uma: LinhaDoLote, outra: LinhaDoLote): boolean {
  return (
    uma.categoriaId === outra.categoriaId &&
    uma.sexo === outra.sexo &&
    uma.era === outra.era &&
    uma.racaId === outra.racaId &&
    uma.racaFazendaId === outra.racaFazendaId
  );
}

function juntarLinha(linhas: ReadonlyArray<LinhaDoLote>, nova: LinhaDoLote): ReadonlyArray<LinhaDoLote> {
  const igual = linhas.find((linha) => ehMesmaLinha(linha, nova));
  if (igual === undefined) return [...linhas, nova];
  const junta = { ...igual, cabecas: igual.cabecas + nova.cabecas, ...pesoDaJuncao(igual, nova) };
  return linhas.map((linha) => (linha === igual ? junta : linha));
}

function pesoDaJuncao(uma: LinhaDoLote, outra: LinhaDoLote) {
  if (uma.cabecas === 0)
    return { pesoMedioKg: outra.pesoMedioKg, pesoDia: outra.pesoDia, pesoEstimado: outra.pesoEstimado };
  if (uma.pesoMedioKg === null || outra.pesoMedioKg === null || uma.pesoDia === null || outra.pesoDia === null) {
    return { pesoMedioKg: null, pesoDia: null, pesoEstimado: false };
  }
  const total = uma.pesoMedioKg * uma.cabecas + outra.pesoMedioKg * outra.cabecas;
  return {
    pesoMedioKg: emGramas(total / (uma.cabecas + outra.cabecas)) / GRAMAS_POR_QUILO,
    pesoDia: uma.pesoDia < outra.pesoDia ? uma.pesoDia : outra.pesoDia,
    pesoEstimado: uma.pesoEstimado || outra.pesoEstimado,
  };
}

export function tirarLinhas(
  lote: LoteDoCampo,
  linhas: ReadonlyArray<LinhaQueSai>,
): Resultado<LoteDoCampo, ErroDoCampo> {
  if (linhas.length === 0) return recusar('sem_itens', 'linhas');
  let composicao = lote.composicao;
  for (const { composicaoId, cabecas } of linhas) {
    const linha = composicao.find(({ id }) => id === composicaoId);
    if (linha === undefined) return recusar('linha_nao_encontrada', 'composicaoId');
    if (!ehCabecas(cabecas)) return recusar('cabecas_invalidas', 'cabecas');
    if (cabecas > linha.cabecas) return recusar('cabecas_acima_do_lote', 'cabecas', linha.cabecas);
    composicao = composicao.map((atual) => (atual === linha ? { ...linha, cabecas: linha.cabecas - cabecas } : atual));
  }
  return sucesso({ ...lote, composicao });
}

export function encerrarSeVazio(lote: LoteDoCampo): LoteDoCampo {
  return cabecasDoLote(lote) === 0 ? { ...lote, ativo: false } : lote;
}

export function acharInsumo(pacote: PacoteDoCampo, insumoId: string): InsumoDoCampo | undefined {
  return pacote.insumos.find(({ id }) => id === insumoId);
}

export function baixarInsumo(
  pacote: PacoteDoCampo,
  item: { readonly insumoId: string; readonly quilos: number },
): AplicacaoNoPacote {
  const insumo = acharInsumo(pacote, item.insumoId);
  if (insumo === undefined) return recusar('insumo_nao_encontrado', 'insumoId');
  if (emGramas(item.quilos) <= 0) return recusar('quantidade_invalida', 'quilos');
  if (emGramas(item.quilos) > emGramas(insumo.quilos)) return recusar('saldo_insuficiente', insumo.nome, insumo.quilos);
  return sucesso(trocarInsumo(pacote, { ...insumo, quilos: somarQuilosDoCampo(insumo.quilos, -item.quilos) }));
}

export function baixarInsumos(
  pacote: PacoteDoCampo,
  itens: ReadonlyArray<{ readonly insumoId: string; readonly quilos: number }>,
): AplicacaoNoPacote {
  let atual = pacote;
  for (const item of itens) {
    const baixado = baixarInsumo(atual, item);
    if (!baixado.ok) return baixado;
    atual = baixado.valor;
  }
  return sucesso(atual);
}

export function trocarInsumo(pacote: PacoteDoCampo, insumo: InsumoDoCampo): PacoteDoCampo {
  return { ...pacote, insumos: pacote.insumos.map((atual) => (atual.id === insumo.id ? insumo : atual)) };
}

export function retiroDoPasto(pacote: PacoteDoCampo, pastoId: string | null): string | undefined {
  return pacote.pastos.find(({ id }) => id === pastoId)?.retiroId;
}
