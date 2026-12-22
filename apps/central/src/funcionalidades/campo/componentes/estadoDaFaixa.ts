import type { FotoNoAparelho, ItemDaFila } from '@central/aplicacao';
import { CODIGO_DE_OUTRA_CONTA } from './motivosDaRecusa.ts';

export type EstadoDaFaixa =
  | { readonly tipo: 'tudo_enviado'; readonly ultimoEnvioEm: string | null }
  | { readonly tipo: 'enviando'; readonly pendentes: number; readonly total: number }
  | { readonly tipo: 'sem_sinal'; readonly pendentes: number }
  | { readonly tipo: 'esperando_envio'; readonly pendentes: number }
  | { readonly tipo: 'envio_falhou'; readonly pendentes: number }
  | { readonly tipo: 'com_problema'; readonly problemas: number }
  | { readonly tipo: 'conflito'; readonly conflitos: number }
  | { readonly tipo: 'muitos_acumulados'; readonly pendentes: number }
  | { readonly tipo: 'aviso_forte'; readonly dias: number; readonly pendentes: number };

export const DIAS_PARA_O_AVISO_FORTE = 5;
export const LIMITE_DE_ACUMULADOS = 50;

const MS_POR_DIA = 86_400_000;

export type EntradaDaFaixa = {
  readonly fila: ReadonlyArray<ItemDaFila>;
  readonly autorId: string;
  readonly online: boolean;
  readonly enviando: boolean;
  readonly envioFalhou?: boolean;
  readonly totalDoEnvio?: number;
  readonly ultimoEnvioEm: string | null;
  readonly agora: number;
};

const ESPERANDO_O_LANCAMENTO: ReadonlyArray<ItemDaFila['situacao']> = ['aguardando_envio', 'recusado', 'rejeitado'];

export function pedeAcao({ situacao }: Pick<ItemDaFila, 'situacao'>): boolean {
  return situacao === 'recusado' || situacao === 'rejeitado';
}

export function esperaOLancamento({ item }: Pick<FotoNoAparelho, 'item'>): boolean {
  return item !== null && ESPERANDO_O_LANCAMENTO.includes(item.situacao);
}

function situacaoDoEnvio(
  pendentes: number,
  { online, enviando, envioFalhou = false, totalDoEnvio = 0 }: EntradaDaFaixa,
): EstadoDaFaixa | null {
  if (!online) return { tipo: 'sem_sinal', pendentes };
  if (enviando) return { tipo: 'enviando', pendentes, total: Math.max(totalDoEnvio, pendentes) };
  if (envioFalhou) return { tipo: 'envio_falhou', pendentes };
  if (pendentes === 0) return null;
  return { tipo: 'esperando_envio', pendentes };
}

export function estadoDaFaixa(entrada: EntradaDaFaixa): EstadoDaFaixa {
  const { fila, autorId, ultimoEnvioEm, agora } = entrada;
  const meus = fila.filter((item) => item.autorId === autorId);
  const pendentes = meus.filter(({ situacao }) => situacao === 'aguardando_envio');
  const problemas = meus.filter(pedeAcao).length;
  const conflitos = meus.filter(({ situacao }) => situacao === 'em_revisao').length;
  const maisAntigo = pendentes.reduce<number | null>((menor, { lancamento }) => {
    const instante = Date.parse(lancamento.registradoEm);
    return menor === null || instante < menor ? instante : menor;
  }, null);
  const dias = maisAntigo === null ? 0 : Math.floor((agora - maisAntigo) / MS_POR_DIA);
  if (dias >= DIAS_PARA_O_AVISO_FORTE) return { tipo: 'aviso_forte', dias, pendentes: pendentes.length };
  if (problemas > 0) return { tipo: 'com_problema', problemas };
  if (conflitos > 0) return { tipo: 'conflito', conflitos };
  if (pendentes.length >= LIMITE_DE_ACUMULADOS) return { tipo: 'muitos_acumulados', pendentes: pendentes.length };
  return situacaoDoEnvio(pendentes.length, entrada) ?? { tipo: 'tudo_enviado', ultimoEnvioEm };
}

export type FilaDeOutraPessoa = {
  readonly autorId: string;
  readonly nome: string | null;
  readonly aguardando: number;
  readonly travados: number;
  readonly emRevisao: number;
  readonly itens: ReadonlyArray<ItemDaFila>;
};

export function esperaOutraConta({ situacao, erro }: Pick<ItemDaFila, 'situacao' | 'erro'>): boolean {
  return situacao === 'aguardando_envio' && erro?.codigo === CODIGO_DE_OUTRA_CONTA;
}

function nomeGuardado(itens: ReadonlyArray<ItemDaFila>): string | null {
  const nomes = itens.map(({ autorNome }) => autorNome?.trim() ?? '').filter((nome) => nome !== '');
  return nomes.at(-1) ?? null;
}

export function filaDeOutrasPessoas(
  fila: ReadonlyArray<ItemDaFila>,
  autorId: string,
): ReadonlyArray<FilaDeOutraPessoa> {
  const porPessoa = new Map<string, ItemDaFila[]>();
  for (const item of fila) {
    if (item.autorId === autorId || item.situacao === 'aceito') continue;
    porPessoa.set(item.autorId, [...(porPessoa.get(item.autorId) ?? []), item]);
  }
  return [...porPessoa].map(([outro, itens]) => ({
    autorId: outro,
    nome: nomeGuardado(itens),
    aguardando: itens.filter((item) => item.situacao === 'aguardando_envio' && !esperaOutraConta(item)).length,
    travados: itens.filter(esperaOutraConta).length,
    emRevisao: itens.filter(({ situacao }) => situacao === 'em_revisao').length,
    itens,
  }));
}
