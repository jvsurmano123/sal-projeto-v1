import type { CampoNoAparelho } from '@central/aplicacao';
import { diaNaFazenda, paraInstante } from '@central/dominio';

export type ProntidaoDoCampo = {
  readonly faltas: ReadonlyArray<string>;
  readonly pacoteDeHoje: boolean;
  readonly deQuando: string;
  readonly horaDoPacote: string;
  readonly pendentes: number;
  readonly problemas: number;
};

function horaCurta(iso: string): string {
  if (iso === '') return '—';
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export type QuemEstaNoCampo = {
  readonly retiroId: string | null;
  readonly usuarioId: string;
  readonly protegido: 'sim' | 'nao' | 'sem_suporte';
};

function diaAnterior(dia: string): string {
  return new Date(Date.parse(`${dia}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

export function diaDoPacote(campo: CampoNoAparelho): string {
  if (campo.baixadoEm === '') return '';
  return diaNaFazenda(paraInstante(Date.parse(campo.baixadoEm)), campo.foto.fuso);
}

function deQuando(campo: CampoNoAparelho): string {
  const dia = diaDoPacote(campo);
  if (dia === campo.hoje) return 'de hoje';
  if (dia === diaAnterior(campo.hoje)) return 'de ontem';
  const [, mes = '', data = ''] = dia.split('-');
  return `de ${data}/${mes}`;
}

function faltaDoPacote(campo: CampoNoAparelho): string {
  if (campo.baixadoEm === '') return 'Baixar os dados da fazenda (ainda não baixados)';
  return `Baixar os dados de hoje (último pacote é ${deQuando(campo)})`;
}

export function prontidaoDoCampo(campo: CampoNoAparelho, quem: QuemEstaNoCampo): ProntidaoDoCampo {
  const meus = campo.fila.filter(({ autorId }) => autorId === quem.usuarioId);
  const pendentes = meus.filter(({ situacao }) => situacao === 'aguardando_envio').length;
  const problemas = meus.filter(({ situacao }) => situacao === 'recusado').length;
  const pacoteDeHoje = diaDoPacote(campo) === campo.hoje;
  return {
    faltas: [
      ...(pacoteDeHoje ? [] : [faltaDoPacote(campo)]),
      ...(quem.protegido === 'nao' ? ['Proteger os dados no aparelho'] : []),
      ...(quem.retiroId === null ? ['Escolher o retiro onde você vai trabalhar'] : []),
    ],
    pacoteDeHoje,
    deQuando: campo.baixadoEm === '' ? 'ainda não baixado' : deQuando(campo),
    horaDoPacote: horaCurta(campo.baixadoEm),
    pendentes,
    problemas,
  };
}

export function resumoDaProntidao({ faltas, horaDoPacote }: ProntidaoDoCampo): string {
  if (faltas.length === 0) return `Pode sair · pacote de hoje ${horaDoPacote}`;
  return `Ainda não · ${String(faltas.length)} ${faltas.length === 1 ? 'coisa falta' : 'coisas faltam'}`;
}

export function resumoDasPendencias({ pendentes, problemas }: ProntidaoDoCampo): string {
  if (pendentes === 0 && problemas === 0) return 'Nada para enviar';
  const partes = [
    ...(pendentes > 0 ? [`${String(pendentes)} a enviar`] : []),
    ...(problemas > 0 ? [`${String(problemas)} com problema`] : []),
  ];
  return partes.join(' · ');
}
