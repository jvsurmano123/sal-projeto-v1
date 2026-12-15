import type { LimitesDaRotina, LimitesDosAlertas, PrazosDasEntregas } from './tipos.ts';

const PERCENTUAL = /(\d+(?:[.,]\d+)?)\s*%/u;
const MESES = /(\d+)\s*m[eê]s/iu;
const DIAS = /(\d+)\s*dias?/iu;
const DIA_DO_MES = /dia\s*(\d+)/iu;
const ULTIMO_DIA_SEGURO_DO_MES = 28;
const ULTIMO_DIA_DE_JANEIRO = 31;
const DIAS_POR_MES = 30;
const DIAS_POR_ANO = 365;
const MESES_POR_ANO = 12;

type ItemDoPadrao = { readonly id?: unknown; readonly limite?: unknown };

function ehRegistro(valor: unknown): valor is Readonly<Record<string, unknown>> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function ehItem(valor: unknown): valor is ItemDoPadrao {
  return ehRegistro(valor);
}

function numero(texto: string): number {
  return Number(texto.replace(',', '.'));
}

function item(conteudo: Readonly<Record<string, unknown>>, id: string): ItemDoPadrao | null {
  const itens = conteudo['itens'];
  if (!Array.isArray(itens)) return null;
  for (const candidato of itens) {
    if (ehItem(candidato) && candidato.id === id) return candidato;
  }
  return null;
}

function janelaEmDias(limite: string): number {
  const meses = MESES.exec(limite)?.[1];
  if (meses === undefined) return DIAS_POR_ANO;
  return Number(meses) === MESES_POR_ANO ? DIAS_POR_ANO : Number(meses) * DIAS_POR_MES;
}

function limitarMortalidade(encontrado: ItemDoPadrao | null): LimitesDosAlertas['mortalidade'] | null {
  if (encontrado === null) return null;
  const limite = encontrado.limite;
  if (typeof limite !== 'string') return null;
  const textoPercentual = PERCENTUAL.exec(limite)?.[1];
  if (textoPercentual === undefined) return null;
  return { percentual: numero(textoPercentual), janelaDias: janelaEmDias(limite) };
}

function limitarEstoque(encontrado: ItemDoPadrao | null): LimitesDosAlertas['estoque'] | null {
  if (encontrado === null) return null;
  const limite = encontrado.limite;
  if (typeof limite !== 'string') return null;
  const dias = DIAS.exec(limite)?.[1];
  return dias === undefined ? null : { dias: Number(dias) };
}

function diasDoItem(encontrado: ItemDoPadrao | null): number | null {
  if (encontrado === null || typeof encontrado.limite !== 'string') return null;
  const dias = DIAS.exec(encontrado.limite)?.[1];
  return dias === undefined ? null : Number(dias);
}

type LeituraDoLimite = { readonly padrao: RegExp; readonly minimo: number; readonly maximo: number };

const DIAS_MAXIMOS_DO_LIMITE = 3650;
const PERCENTUAL_MAXIMO = 100;
const PERCENTUAL_MINIMO = 0.01;

const LEITURA_DO_LIMITE = new Map<string, LeituraDoLimite>([
  ['mortalidade', { padrao: PERCENTUAL, minimo: PERCENTUAL_MINIMO, maximo: PERCENTUAL_MAXIMO }],
  ['estoque', { padrao: DIAS, minimo: 1, maximo: DIAS_MAXIMOS_DO_LIMITE }],
  ['renovacao', { padrao: DIAS, minimo: 1, maximo: DIAS_MAXIMOS_DO_LIMITE }],
  ['visita-fora-da-frequencia', { padrao: DIAS, minimo: 0, maximo: DIAS_MAXIMOS_DO_LIMITE }],
  ['entrega-relatorio-da-visita', { padrao: DIAS, minimo: 1, maximo: DIAS_MAXIMOS_DO_LIMITE }],
  ['entrega-fechamento', { padrao: DIA_DO_MES, minimo: 1, maximo: ULTIMO_DIA_SEGURO_DO_MES }],
  ['entrega-pan', { padrao: DIA_DO_MES, minimo: 1, maximo: ULTIMO_DIA_DE_JANEIRO }],
]);

export function limiteLegivelPeloMotor(id: string, limite: string): boolean {
  const leitura = LEITURA_DO_LIMITE.get(id);
  if (leitura === undefined) return true;
  const texto = leitura.padrao.exec(limite)?.[1];
  if (texto === undefined) return false;
  const valor = numero(texto);
  return Number.isFinite(valor) && valor >= leitura.minimo && valor <= leitura.maximo;
}

export const SEM_LIMITES_DA_ROTINA: LimitesDaRotina = { renovacao: null, frequencia: null };

export function limitesDaRotinaDoPadrao(conteudo: unknown): LimitesDaRotina {
  if (!ehRegistro(conteudo) || conteudo['tipo'] !== 'alertas') return SEM_LIMITES_DA_ROTINA;
  const renovacao = diasDoItem(item(conteudo, 'renovacao'));
  const tolerancia = diasDoItem(item(conteudo, 'visita-fora-da-frequencia'));
  return {
    renovacao: renovacao === null ? null : { dias: renovacao },
    frequencia: tolerancia === null ? null : { toleranciaDias: tolerancia },
  };
}

export function limitesDoPadraoDeAlertas(conteudo: unknown): LimitesDosAlertas | null {
  if (!ehRegistro(conteudo) || conteudo['tipo'] !== 'alertas') return null;
  const mortalidade = limitarMortalidade(item(conteudo, 'mortalidade'));
  const estoque = limitarEstoque(item(conteudo, 'estoque'));
  if (mortalidade === null || estoque === null) return null;
  return { mortalidade, estoque };
}

function positivo(valor: number | undefined, padrao: number): number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor > 0 ? valor : padrao;
}

function inteiroPositivo(valor: number | undefined, padrao: number): number {
  return Math.trunc(positivo(valor, padrao));
}

export function aplicarAjustesDosLimites(
  limites: LimitesDosAlertas,
  ajustes: Readonly<Record<string, number>>,
): LimitesDosAlertas {
  return {
    mortalidade: {
      percentual: positivo(ajustes['mortalidade.percentual'], limites.mortalidade.percentual),
      janelaDias: inteiroPositivo(ajustes['mortalidade.janela_dias'], limites.mortalidade.janelaDias),
    },
    estoque: { dias: inteiroPositivo(ajustes['estoque.dias'], limites.estoque.dias) },
  };
}

function inteiroNaoNegativo(valor: number | undefined, padrao: number): number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 ? Math.trunc(valor) : padrao;
}

export function aplicarAjustesDaRotina(
  limites: LimitesDaRotina,
  ajustes: Readonly<Record<string, number>>,
): LimitesDaRotina {
  return {
    renovacao:
      limites.renovacao === null ? null : { dias: inteiroPositivo(ajustes['renovacao.dias'], limites.renovacao.dias) },
    frequencia:
      limites.frequencia === null
        ? null
        : {
            toleranciaDias: inteiroNaoNegativo(
              ajustes['frequencia.tolerancia_dias'],
              limites.frequencia.toleranciaDias,
            ),
          },
  };
}

function diaDoMesDoItem(encontrado: ItemDoPadrao | null): number | null {
  if (encontrado === null || typeof encontrado.limite !== 'string') return null;
  const dia = DIA_DO_MES.exec(encontrado.limite)?.[1];
  return dia === undefined ? null : Number(dia);
}

export function prazosDasEntregasDoPadrao(conteudo: unknown): PrazosDasEntregas | null {
  if (!ehRegistro(conteudo) || conteudo['tipo'] !== 'alertas') return null;
  const relatorioDias = diasDoItem(item(conteudo, 'entrega-relatorio-da-visita'));
  const fechamentoDia = diaDoMesDoItem(item(conteudo, 'entrega-fechamento'));
  const panDia = diaDoMesDoItem(item(conteudo, 'entrega-pan'));
  if (relatorioDias === null || fechamentoDia === null || panDia === null) return null;
  return { relatorioDias, fechamentoDia, panDia };
}

function diaEntre(valor: number | undefined, padrao: number, maximo: number): number {
  const lido = inteiroPositivo(valor, padrao);
  return lido > maximo ? padrao : lido;
}

export function aplicarAjustesDosPrazos(
  prazos: PrazosDasEntregas | null,
  ajustes: Readonly<Record<string, number>>,
): PrazosDasEntregas | null {
  if (prazos === null) return null;
  return {
    relatorioDias: inteiroPositivo(ajustes['entrega.relatorio_dias'], prazos.relatorioDias),
    fechamentoDia: diaEntre(ajustes['entrega.fechamento_dia'], prazos.fechamentoDia, ULTIMO_DIA_SEGURO_DO_MES),
    panDia: diaEntre(ajustes['entrega.pan_dia'], prazos.panDia, ULTIMO_DIA_DE_JANEIRO),
  };
}
