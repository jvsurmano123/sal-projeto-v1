import type { TipoDeAviso } from './preferencias.ts';

export const TIPOS_DE_PESSOA_DO_AVISO = ['maxima', 'fazenda'] as const;

export type TipoDePessoaDoAviso = (typeof TIPOS_DE_PESSOA_DO_AVISO)[number];

export type MensagemDePush = {
  readonly titulo: string;
  readonly texto: string;
  readonly destino: string;
  readonly etiqueta: string;
};

export const LIMITE_DO_TEXTO_DO_PUSH = 400;
export const LIMITE_DO_TITULO_DO_PUSH = 120;
export const DESTINO_PADRAO_DO_PUSH = '/';
export const LIMITE_DA_ETIQUETA_DO_PUSH = 64;
export const LIMITE_DO_DESTINO_DO_PUSH = 512;

const DESTINO_DA_MAXIMA: Readonly<Partial<Record<TipoDeAviso, string>>> = {
  alerta: '/alertas',
  acao_atribuida_ou_vencendo: '/acoes',
  extrato_de_despesas: '/despesas',
};

export type AlvoDoPush = {
  readonly tipo: TipoDeAviso;
  readonly tipoDaPessoa: TipoDePessoaDoAviso | null;
  readonly fazendaId: string | null;
};

export function destinoDoAvisoNoPush(alvo: AlvoDoPush): string {
  if (alvo.tipoDaPessoa === 'maxima') return DESTINO_DA_MAXIMA[alvo.tipo] ?? '/notificacoes';
  if (alvo.tipoDaPessoa === 'fazenda' && alvo.fazendaId !== null && alvo.fazendaId !== '') {
    return `/fazenda/${encodeURIComponent(alvo.fazendaId)}/notificacoes`;
  }
  return DESTINO_PADRAO_DO_PUSH;
}

export function ehTipoDePessoaDoAviso(valor: unknown): valor is TipoDePessoaDoAviso {
  return TIPOS_DE_PESSOA_DO_AVISO.some((tipo) => tipo === valor);
}

function cortar(texto: string, limite: number): string {
  const letras = Array.from(texto.trim());
  if (letras.length <= limite) return letras.join('');
  return `${letras
    .slice(0, limite - 1)
    .join('')
    .trimEnd()}…`;
}

export function montarMensagemDePush(mensagem: MensagemDePush): MensagemDePush {
  return {
    titulo: cortar(mensagem.titulo, LIMITE_DO_TITULO_DO_PUSH),
    texto: cortar(mensagem.texto, LIMITE_DO_TEXTO_DO_PUSH),
    destino:
      ehDestinoInterno(mensagem.destino) && mensagem.destino.length <= LIMITE_DO_DESTINO_DO_PUSH
        ? mensagem.destino
        : DESTINO_PADRAO_DO_PUSH,
    etiqueta: Array.from(mensagem.etiqueta).slice(0, LIMITE_DA_ETIQUETA_DO_PUSH).join(''),
  };
}

const PRIMEIRO_CARACTERE_VISIVEL = 33;
const CARACTERE_DE_APAGAR = 127;

function caractereSeguroNoDestino(caractere: string): boolean {
  const codigo = caractere.codePointAt(0) ?? 0;
  return codigo >= PRIMEIRO_CARACTERE_VISIVEL && codigo !== CARACTERE_DE_APAGAR && caractere !== '\\';
}

export function ehDestinoInterno(destino: string): boolean {
  return destino.startsWith('/') && !destino.startsWith('//') && Array.from(destino).every(caractereSeguroNoDestino);
}
