import type { TipoDeEventoDaLinhaDoTempoDaTelaDeVisao } from '@central/aplicacao';
import type { EventoLido } from './linhaDoTempoDaFazenda.ts';

const TIPOS_DO_REBANHO = new Set([
  'nascimento',
  'morte',
  'pesagem',
  'desmama',
  'mudanca_categoria',
  'transferencia',
  'compra',
  'venda',
  'abate',
  'lote_criado',
]);

const TIPOS_DA_PASTAGEM = new Set(['avaliacao_pasto', 'chuva', 'vedacao', 'trato_executado']);

function campoDoPayload(payload: unknown, campo: string): unknown {
  if (typeof payload !== 'object' || payload === null || !(campo in payload)) return null;
  const valor: unknown = Reflect.get(payload, campo);
  return valor;
}

function numeroDoPayload(payload: unknown, campo: string): number | undefined {
  const valor = campoDoPayload(payload, campo);
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

function textoDoPayload(payload: unknown, campo: string): string | undefined {
  const valor = campoDoPayload(payload, campo);
  return typeof valor === 'string' && valor !== '' ? valor : undefined;
}

function somaDosCampos(payload: unknown, campo: string): number {
  const linhas = campoDoPayload(payload, 'linhas');
  if (!Array.isArray(linhas)) return 0;
  return linhas.reduce<number>((soma, linha) => soma + (numeroDoPayload(linha, campo) ?? 0), 0);
}

function cabecas(payload: unknown): string {
  return `${String(somaDosCampos(payload, 'cabecas'))} cab`;
}

function tituloDePesagem(payload: unknown): string {
  const linhas = campoDoPayload(payload, 'linhas');
  return `Pesagem · ${String(Array.isArray(linhas) ? linhas.length : 0)} linha(s)`;
}

function tituloDeAvaliacao(payload: unknown, pastos: ReadonlyMap<string, string>): string {
  const pastoId = textoDoPayload(payload, 'pastoId');
  const pasto = pastoId === undefined ? 'pasto' : (pastos.get(pastoId) ?? 'pasto');
  const condicao = textoDoPayload(payload, 'condicao');
  return `Avaliação de pasto · ${pasto}${condicao === undefined ? '' : ` · condição ${condicao}`}`;
}

function tituloDeChuva(payload: unknown): string {
  const leituras = campoDoPayload(payload, 'leituras');
  const milimetros = Array.isArray(leituras)
    ? leituras.reduce<number>((soma, leitura) => soma + (numeroDoPayload(leitura, 'milimetros') ?? 0), 0)
    : 0;
  return `Chuva · ${milimetros.toLocaleString('pt-BR')} mm`;
}

function tituloDeVedacao(payload: unknown, pastos: ReadonlyMap<string, string>): string {
  const pastoId = textoDoPayload(payload, 'pastoId');
  return `Pasto vedado · ${pastoId === undefined ? 'pasto' : (pastos.get(pastoId) ?? 'pasto')}`;
}

type Titulo = (payload: unknown, pastos: ReadonlyMap<string, string>) => string;

const TITULOS: Readonly<Record<string, Titulo>> = {
  nascimento: (payload) => `Nascimento · ${cabecas(payload)}`,
  morte: (payload) => `Morte · ${cabecas(payload)}`,
  pesagem: (payload) => tituloDePesagem(payload),
  desmama: (payload) => `Desmama · ${cabecas(payload)}`,
  mudanca_categoria: (payload) => `Mudança de categoria · ${cabecas(payload)}`,
  transferencia: () => 'Transferência de lote',
  compra: (payload) => `Compra · ${cabecas(payload)}`,
  venda: (payload) => `Venda · ${cabecas(payload)}`,
  abate: (payload) => `Abate · ${cabecas(payload)}`,
  lote_criado: (payload) => `Lote criado · ${textoDoPayload(payload, 'nome') ?? 'sem nome'}`,
  avaliacao_pasto: (payload, pastos) => tituloDeAvaliacao(payload, pastos),
  chuva: (payload) => tituloDeChuva(payload),
  vedacao: (payload, pastos) => tituloDeVedacao(payload, pastos),
  trato_executado: (payload) => `Trato executado · ${String(numeroDoPayload(payload, 'areaFeitaHa') ?? 0)} ha`,
};

export function tipoDoEvento(tipo: string): TipoDeEventoDaLinhaDoTempoDaTelaDeVisao | undefined {
  if (TIPOS_DO_REBANHO.has(tipo)) return 'rebanho';
  if (TIPOS_DA_PASTAGEM.has(tipo)) return 'pastagem';
  return undefined;
}

export function morreuNoEvento(tipo: string, payload: unknown): boolean {
  return tipo === 'morte' && (numeroDoPayload(payload, 'cabecas') ?? 0) > 0;
}

export function tituloDoEvento(evento: EventoLido, pastos: ReadonlyMap<string, string>): string | null {
  const titulo = TITULOS[evento.tipo];
  return titulo === undefined ? null : titulo(evento.payload, pastos);
}
