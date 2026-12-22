import type { CampoNoAparelho } from '@central/aplicacao';
import { diaNaFazenda, paraInstante } from '@central/dominio';
import type { AparelhoDoCampo } from '../dados/useAparelhoDoCampo.ts';
import type { RegistroLido } from '../dados/useRegistroDoAparelho.ts';
import { pedeAcao } from './estadoDaFaixa.ts';

export type FaltaDoCampo = {
  readonly tipo: 'dados' | 'retiro' | 'abrir_sem_sinal' | 'protecao';
  readonly texto: string;
};

export type ConexaoDoCampo = 'com_internet' | 'sem_internet';

export type CondicoesDoCampo = {
  readonly retiroId: string | null;
  readonly usuarioId: string;
  readonly aparelho: Pick<AparelhoDoCampo, 'leitura' | 'protegido' | 'abreSemSinal'>;
  readonly registro: RegistroLido;
  readonly conexao: ConexaoDoCampo;
};

export type ProntidaoDoCampo = {
  readonly situacao: 'lendo' | 'pronto' | 'pronto_com_aviso' | 'falta';
  readonly faltas: ReadonlyArray<FaltaDoCampo>;
  readonly pacoteDeHoje: boolean;
  readonly horaDosDados: string;
  readonly pendentes: number;
  readonly problemas: number;
};

const MS_POR_DIA = 86_400_000;

function diaAnterior(dia: string): string {
  return new Date(Date.parse(`${dia}T12:00:00Z`) - MS_POR_DIA).toISOString().slice(0, 10);
}

export function diaDoPacote(campo: CampoNoAparelho): string {
  if (campo.baixadoEm === '') return '';
  return diaNaFazenda(paraInstante(Date.parse(campo.baixadoEm)), campo.foto.fuso);
}

export function dataDosDados(campo: CampoNoAparelho): string {
  const [, mes = '', data = ''] = diaDoPacote(campo).split('-');
  return `${data}/${mes}`;
}

export function horaDosDados({ baixadoEm, foto }: CampoNoAparelho): string {
  if (baixadoEm === '') return '—';
  return new Date(baixadoEm).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: foto.fuso,
  });
}

function faltaDosDados(campo: CampoNoAparelho): string {
  if (campo.baixadoEm === '') return 'Baixar os dados da fazenda';
  const quando = diaDoPacote(campo) === diaAnterior(campo.hoje) ? 'ontem' : dataDosDados(campo);
  return `Baixar os dados de hoje (os daqui são de ${quando})`;
}

function faltasDoCampo(campo: CampoNoAparelho, { retiroId, aparelho }: CondicoesDoCampo): ReadonlyArray<FaltaDoCampo> {
  const deHoje = diaDoPacote(campo) === campo.hoje;
  return [
    ...(deHoje ? [] : [{ tipo: 'dados', texto: faltaDosDados(campo) } as const]),
    ...(retiroId === null ? [{ tipo: 'retiro', texto: 'Escolher o retiro onde você vai trabalhar' } as const] : []),
    ...(aparelho.abreSemSinal === 'sim'
      ? []
      : [{ tipo: 'abrir_sem_sinal', texto: 'Deixar a Central abrir sem sinal' } as const]),
    ...(aparelho.protegido === 'nao' ? [{ tipo: 'protecao', texto: 'Proteger os dados deste aparelho' } as const] : []),
  ];
}

function situacaoDaProntidao(
  faltas: ReadonlyArray<FaltaDoCampo>,
  { aparelho, registro, conexao }: CondicoesDoCampo,
): ProntidaoDoCampo['situacao'] {
  if (aparelho.leitura === 'lendo' || registro === 'lendo') return 'lendo';
  if (faltas.length > 0) return 'falta';
  const temAviso = registro === 'falhou' || (registro === 'tentando' && conexao === 'sem_internet');
  return temAviso ? 'pronto_com_aviso' : 'pronto';
}

export function prontidaoDoCampo(campo: CampoNoAparelho, condicoes: CondicoesDoCampo): ProntidaoDoCampo {
  const meus = campo.fila.filter(({ autorId }) => autorId === condicoes.usuarioId);
  const faltas = faltasDoCampo(campo, condicoes);
  return {
    situacao: situacaoDaProntidao(faltas, condicoes),
    faltas,
    pacoteDeHoje: diaDoPacote(campo) === campo.hoje,
    horaDosDados: horaDosDados(campo),
    pendentes: meus.filter(({ situacao }) => situacao === 'aguardando_envio').length,
    problemas: meus.filter(pedeAcao).length,
  };
}

export function tituloDaProntidao({ situacao }: ProntidaoDoCampo): string {
  if (situacao === 'lendo') return 'Conferindo este aparelho…';
  return situacao === 'falta' ? 'Ainda não está pronto' : 'Pronto: pode lançar sem sinal';
}

export function resumoDaProntidao({ situacao, faltas, horaDosDados: hora }: ProntidaoDoCampo): string {
  switch (situacao) {
    case 'lendo':
      return 'Conferindo…';
    case 'pronto':
      return `Pode sair · dados de hoje, ${hora}`;
    case 'pronto_com_aviso':
      return 'Pode sair · veja 1 aviso';
    case 'falta':
      return faltas.length === 1 ? 'Ainda não · falta 1 coisa' : `Ainda não · faltam ${String(faltas.length)} coisas`;
  }
}

export function resumoDasPendencias({ pendentes, problemas }: ProntidaoDoCampo): string {
  if (pendentes === 0 && problemas === 0) return 'Nada para enviar';
  const partes = [
    ...(pendentes > 0 ? [`${String(pendentes)} para enviar`] : []),
    ...(problemas > 0 ? [`${String(problemas)} com problema`] : []),
  ];
  return partes.join(' · ');
}

export type GuardadosAoSair = { readonly problemas: number; readonly fotos: number };

const SO_LANCAMENTOS: GuardadosAoSair = { problemas: 0, fotos: 0 };

function contar(quantos: number, um: string, varios: string): ReadonlyArray<string> {
  if (quantos === 0) return [];
  return [`${String(quantos)} ${quantos === 1 ? um : varios}`];
}

function guardadosNoAparelho(pendentes: number, { problemas, fotos }: GuardadosAoSair): string {
  const partes = [
    ...contar(pendentes, 'lançamento não enviado', 'lançamentos não enviados'),
    ...contar(problemas, 'lançamento com problema', 'lançamentos com problema'),
    ...contar(fotos, 'foto não enviada', 'fotos não enviadas'),
  ];
  return new Intl.ListFormat('pt-BR', { type: 'conjunction' }).format(partes);
}

function ondeFicam(pendentes: number, { problemas, fotos }: GuardadosAoSair): string {
  const lancamentos = pendentes + problemas;
  if (lancamentos + fotos > 1) return lancamentos === 0 ? 'Elas ficam guardadas' : 'Eles ficam guardados';
  return fotos === 1 ? 'Ela fica guardada' : 'Ele fica guardado';
}

export function avisoAntesDeSair(pendentes: number, outros: GuardadosAoSair = SO_LANCAMENTOS): string | null {
  const alemDosPendentes = outros.problemas + outros.fotos;
  if (pendentes + alemDosPendentes === 0) return null;
  const entrada =
    alemDosPendentes === 0
      ? 'Para enviar, entre de novo aqui com a sua conta.'
      : `Só esta conta, ao entrar de novo neste aparelho, envia${outros.problemas > 0 ? ' ou corrige' : ''}.`;
  return `Você tem ${guardadosNoAparelho(pendentes, outros)}. ${ondeFicam(pendentes, outros)} neste aparelho. ${entrada}`;
}
