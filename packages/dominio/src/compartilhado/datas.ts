import { ErroInterno } from './erroInterno.ts';
import { marcar, type Marca } from './marca.ts';
import { falha, sucesso, type Resultado } from './resultado.ts';

export type Instante = Marca<number, 'Instante'>;

export type DiaDaFazenda = Marca<string, 'DiaDaFazenda'>;

export type Fuso = Marca<string, 'Fuso'>;

export type ErroDeDiaDaFazenda = { readonly codigo: 'dia_da_fazenda_invalido'; readonly informado: string };

export type ErroDeFuso = { readonly codigo: 'fuso_invalido'; readonly informado: string };

const PRIMEIRO_INSTANTE_ACEITO_1000_01_02 = -30_610_137_600_000;
const ULTIMO_INSTANTE_ACEITO_9999_12_30 = 253_402_214_399_999;
const MILISSEGUNDOS_POR_DIA = 86_400_000;
const FORMATO_DO_DIA = /^[1-9]\d{3}-\d{2}-\d{2}$/;
const FORMATO_DO_FUSO_IANA = /^(UTC|[A-Za-z]+(\/[A-Za-z0-9_+-]+)+)$/;
const PARTES_DO_DIA = ['year', 'month', 'day'] as const;
export const FUSO_UTC = marcar<string, 'Fuso'>('UTC');

export function paraInstante(milissegundosDesde1970: number): Instante {
  const ehInstanteAceito =
    Number.isInteger(milissegundosDesde1970) &&
    milissegundosDesde1970 >= PRIMEIRO_INSTANTE_ACEITO_1000_01_02 &&
    milissegundosDesde1970 <= ULTIMO_INSTANTE_ACEITO_9999_12_30;
  if (!ehInstanteAceito) {
    throw new ErroInterno(`Instante fora do intervalo aceito: ${String(milissegundosDesde1970)}`);
  }
  return marcar<number, 'Instante'>(milissegundosDesde1970);
}

export function criarFuso(informado: string): Resultado<Fuso, ErroDeFuso> {
  const canonico = FORMATO_DO_FUSO_IANA.test(informado) ? nomeCanonicoDoFuso(informado) : undefined;
  if (canonico === undefined) {
    return falha({ codigo: 'fuso_invalido', informado });
  }
  return sucesso(marcar<string, 'Fuso'>(canonico));
}

export function criarDiaDaFazenda(informado: string): Resultado<DiaDaFazenda, ErroDeDiaDaFazenda> {
  if (!ehDiaDeCalendario(informado)) {
    return falha({ codigo: 'dia_da_fazenda_invalido', informado });
  }
  return sucesso(marcar<string, 'DiaDaFazenda'>(informado));
}

export function paraDiaDaFazenda(instante: Instante, fusoDaFazenda: Fuso): DiaDaFazenda {
  return marcar<string, 'DiaDaFazenda'>(formatarDia(instante, fusoDaFazenda));
}

export function ehDepoisDe(dia: DiaDaFazenda, referencia: DiaDaFazenda): boolean {
  return dia > referencia;
}

export function contarDiasEntre(inicio: DiaDaFazenda, fim: DiaDaFazenda): number {
  return (meiaNoiteEmUtc(fim) - meiaNoiteEmUtc(inicio)) / MILISSEGUNDOS_POR_DIA;
}

function nomeCanonicoDoFuso(nome: string): string | undefined {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: nome }).resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

function ehDiaDeCalendario(informado: string): boolean {
  if (!FORMATO_DO_DIA.test(informado)) {
    return false;
  }
  const meiaNoite = meiaNoiteEmUtc(informado);
  return !Number.isNaN(meiaNoite) && formatarDia(meiaNoite, FUSO_UTC) === informado;
}

function meiaNoiteEmUtc(dia: string): number {
  return Date.parse(`${dia}T00:00:00.000Z`);
}

function formatarDia(milissegundosDesde1970: number, fuso: Fuso): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: fuso,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(milissegundosDesde1970);
  return PARTES_DO_DIA.map((tipo) =>
    partes
      .filter((parte) => parte.type === tipo)
      .map((parte) => parte.value)
      .join(''),
  ).join('-');
}
