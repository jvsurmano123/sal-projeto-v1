export const FORMAS_DA_MEDIDA = ['numero', 'escala', 'por_pasto'] as const;
export const SENTIDOS_DO_ALVO = ['minimo', 'maximo'] as const;
export const LIMITES_DA_ESCALA = { minimo: 0, maximo: 5 } as const;
export const CASAS_DA_MEDIDA = 2;
export const LIMITE_DA_MEDIDA = 100_000;
export const TIPO_SEM_MEDIDA = 'Ok · Atenção · Problema';

export type AlvoDaMedida = { readonly sentido: (typeof SENTIDOS_DO_ALVO)[number]; readonly valor: number };

export type MedidaDoItem = {
  readonly forma: (typeof FORMAS_DA_MEDIDA)[number];
  readonly unidade: string;
  readonly alvo: AlvoDaMedida | null;
};

type TextosDoTipo = { readonly tipo: string; readonly detalheDoTipo: string };

type PerguntaComTextos = TextosDoTipo & { readonly pergunta: string };

export type PerguntaComMedida = PerguntaComTextos & { readonly medida?: MedidaDoItem | null | undefined };

const TIPO_DA_ESCALA = 'Escala 0–5';
const PORTUGUES = 'pt-BR';
const NUMERO_DIGITADO = /^\d+(?:[.,]\d{1,2})?$/u;
const ALVO_ESCRITO = /· alvo ([≥≤]) (\d+(?:,\d{1,2})?)$/u;
const TIPO_NUMERO = /^Número(?: \(([^()]+)\))?( · por pasto)?(?: · alvo(?: [≥≤] \d+(?:,\d{1,2})?)?)?$/u;
const TIPO_ESCALA = /^Escala 0–5(?: · alvo(?: [≥≤] \d+(?:,\d{1,2})?)?)?$/u;
const UNIDADE_NA_PERGUNTA = /\(([^()\d]+)\)$/u;

export function lerNumeroDaMedida(digitado: string): number | null {
  const texto = digitado.trim();
  if (!NUMERO_DIGITADO.test(texto)) return null;
  const valor = Number(texto.replace(',', '.'));
  return valor < LIMITE_DA_MEDIDA ? valor : null;
}

export function formatarNumeroDaMedida(valor: number): string {
  return new Intl.NumberFormat(PORTUGUES, { maximumFractionDigits: CASAS_DA_MEDIDA }).format(valor);
}

function numeroSemMilhar(valor: number): string {
  return String(valor).replace('.', ',');
}

function alvoEscrito(texto: string): AlvoDaMedida | null {
  const [, sinal, numero] = ALVO_ESCRITO.exec(texto) ?? [];
  const valor = numero === undefined ? null : lerNumeroDaMedida(numero);
  return valor === null ? null : { sentido: sinal === '≥' ? 'minimo' : 'maximo', valor };
}

function textoQueDescreve({ tipo, detalheDoTipo }: TextosDoTipo): string {
  const detalhe = detalheDoTipo.trim();
  const conhecido = TIPO_NUMERO.test(detalhe) || TIPO_ESCALA.test(detalhe);
  return conhecido && detalhe.startsWith(tipo.trim()) ? detalhe : tipo.trim();
}

function medidaPelosTextos(item: PerguntaComTextos): MedidaDoItem | null {
  const texto = textoQueDescreve(item);
  if (TIPO_ESCALA.test(texto)) return { forma: 'escala', unidade: '', alvo: alvoEscrito(texto) };
  const numero = TIPO_NUMERO.exec(texto);
  if (numero === null) return null;
  const [, unidade, porPasto] = numero;
  return {
    forma: porPasto === undefined ? 'numero' : 'por_pasto',
    unidade: unidade ?? UNIDADE_NA_PERGUNTA.exec(item.pergunta.trim())?.[1] ?? '',
    alvo: alvoEscrito(texto),
  };
}

export function medidaDoItem(item: PerguntaComMedida): MedidaDoItem | null {
  return item.medida === undefined ? medidaPelosTextos(item) : item.medida;
}

function tipoEscrito({ forma, unidade }: MedidaDoItem): string {
  if (forma === 'escala') return TIPO_DA_ESCALA;
  const numero = unidade.trim() === '' ? 'Número' : `Número (${unidade.trim()})`;
  return forma === 'por_pasto' ? `${numero} · por pasto` : numero;
}

export function textosDoTipo(medida: MedidaDoItem | null): TextosDoTipo {
  if (medida === null) return { tipo: TIPO_SEM_MEDIDA, detalheDoTipo: TIPO_SEM_MEDIDA };
  const tipo = tipoEscrito(medida);
  if (medida.alvo === null) return { tipo, detalheDoTipo: tipo };
  const sinal = medida.alvo.sentido === 'minimo' ? '≥' : '≤';
  return { tipo, detalheDoTipo: `${tipo} · alvo ${sinal} ${numeroSemMilhar(medida.alvo.valor)}` };
}

export function itemComMedida<T extends PerguntaComMedida>(
  item: T,
  medida: MedidaDoItem | null,
): T & { readonly medida: MedidaDoItem | null } {
  return { ...item, ...textosDoTipo(medida), medida };
}

export function textoDaMedida(medida: Pick<MedidaDoItem, 'forma' | 'unidade'> | null, valor: number): string {
  const numero = formatarNumeroDaMedida(valor);
  if (medida === null) return numero;
  if (medida.forma === 'escala') return `Nível ${numero}`;
  return medida.unidade.trim() === '' ? numero : `${numero} ${medida.unidade.trim()}`;
}

export function textoDoAlvo(medida: MedidaDoItem | null): string | null {
  if (medida?.alvo === null || medida === null) return null;
  const lado = medida.alvo.sentido === 'minimo' ? 'ou mais' : 'ou menos';
  const valor = textoDaMedida(medida, medida.alvo.valor);
  return `Alvo: ${medida.forma === 'escala' ? valor.toLowerCase() : valor} ${lado}`;
}

function valorCabe(valor: number, limite: number): boolean {
  return Number.isFinite(valor) && valor >= 0 && valor <= limite;
}

export function medidaCompleta(medida: MedidaDoItem | null | undefined): boolean {
  if (medida === null || medida === undefined) return true;
  const { forma, unidade, alvo } = medida;
  const limite = forma === 'escala' ? LIMITES_DA_ESCALA.maximo : LIMITE_DA_MEDIDA;
  if (forma !== 'escala' && unidade.trim() === '') return false;
  return alvo === null || valorCabe(alvo.valor, limite);
}
