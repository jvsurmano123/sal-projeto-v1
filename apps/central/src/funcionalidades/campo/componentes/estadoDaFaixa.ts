import type { ItemDaFila } from '@central/aplicacao';

export type EstadoDaFaixa =
  | { readonly tipo: 'tudo_enviado'; readonly ultimoEnvioEm: string | null }
  | { readonly tipo: 'enviando'; readonly pendentes: number; readonly total: number }
  | { readonly tipo: 'sem_sinal'; readonly pendentes: number }
  | { readonly tipo: 'envio_falhou'; readonly pendentes: number }
  | { readonly tipo: 'com_problema'; readonly problemas: number }
  | { readonly tipo: 'revisao'; readonly revisao: number }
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

function situacaoDoEnvio(
  pendentes: number,
  { online, enviando, envioFalhou = false, totalDoEnvio = 0 }: EntradaDaFaixa,
): EstadoDaFaixa | null {
  if (!online) return { tipo: 'sem_sinal', pendentes };
  if (pendentes === 0) return null;
  if (enviando) return { tipo: 'enviando', pendentes, total: Math.max(totalDoEnvio, pendentes) };
  return envioFalhou ? { tipo: 'envio_falhou', pendentes } : { tipo: 'sem_sinal', pendentes };
}

export function estadoDaFaixa(entrada: EntradaDaFaixa): EstadoDaFaixa {
  const { fila, autorId, ultimoEnvioEm, agora } = entrada;
  const meus = fila.filter((item) => item.autorId === autorId);
  const pendentes = meus.filter(({ situacao }) => situacao === 'aguardando_envio');
  const problemas = meus.filter(({ situacao }) => situacao === 'recusado').length;
  const revisao = meus.filter(({ situacao }) => situacao === 'aguardando_revisao').length;
  const conflitos = meus.filter(({ situacao }) => situacao === 'em_revisao').length;
  const maisAntigo = pendentes.reduce<number | null>((menor, { lancamento }) => {
    const instante = Date.parse(lancamento.registradoEm);
    return menor === null || instante < menor ? instante : menor;
  }, null);
  const dias = maisAntigo === null ? 0 : Math.floor((agora - maisAntigo) / MS_POR_DIA);
  if (dias >= DIAS_PARA_O_AVISO_FORTE) return { tipo: 'aviso_forte', dias, pendentes: pendentes.length };
  if (problemas > 0) return { tipo: 'com_problema', problemas };
  if (revisao > 0) return { tipo: 'revisao', revisao };
  if (conflitos > 0) return { tipo: 'conflito', conflitos };
  if (pendentes.length >= LIMITE_DE_ACUMULADOS) return { tipo: 'muitos_acumulados', pendentes: pendentes.length };
  return situacaoDoEnvio(pendentes.length, entrada) ?? { tipo: 'tudo_enviado', ultimoEnvioEm };
}
