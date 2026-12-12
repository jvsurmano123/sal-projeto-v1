import type {
  AjusteDaRevisaoDaTelaDeRotina,
  DadosDasRevisoesDaTelaDeRotina,
  ItemDeRevisaoDaTelaDeRotina,
} from '@central/aplicacao';

import type { Nome } from '../fazendaDoDono/entregasDaFazenda.ts';
import { diaCurto, diaNoFuso, horaNoFuso } from '../fazendaDoDono/formatos.ts';
import { nomeDoLancamento, resumoDoLancamento } from '../fazendaDoDono/lancamentosDoCampo.ts';
import type { LinhaDoEvento, LinhaDaRevisao } from '../fazendaDoDono/revisoesDaFazenda.ts';

export type LidoDasRevisoes = {
  readonly fuso: string;
  readonly revisoes: readonly LinhaDaRevisao[];
  readonly eventos: readonly LinhaDoEvento[];
  readonly nomes: readonly Nome[];
  readonly resolvidasEm30Dias: number;
};

function nomeDe(nomes: readonly Nome[], usuarioId: string): string {
  return nomes.find((nome) => nome.usuarioId === usuarioId)?.nome ?? 'Equipe Máxima';
}

function detalheDaRevisao(revisao: LinhaDaRevisao, campo: string): string | null {
  if (typeof revisao.detalhe !== 'object' || revisao.detalhe === null) return null;
  const valor: unknown = Reflect.get(revisao.detalhe, campo);
  return typeof valor === 'string' ? valor : null;
}

function kmFinalDaRevisao(revisao: LinhaDaRevisao): string | null {
  if (typeof revisao.detalhe !== 'object' || revisao.detalhe === null) return null;
  const valor: unknown = Reflect.get(revisao.detalhe, 'kmFinal');
  return typeof valor === 'number' ? valor.toLocaleString('pt-BR') : null;
}

function autorDeclarado(revisao: LinhaDaRevisao, evento: LinhaDoEvento, nomes: readonly Nome[]): string {
  const declarado = detalheDaRevisao(revisao, 'autor_declarado');
  return declarado === null ? nomeDe(nomes, evento.autor_id) : nomeDe(nomes, declarado);
}

type CasoDaRevisao = 'visita_repetida' | 'km_apos_encerrar' | 'vinculo' | 'conflito' | 'generico';

const CASOS_DA_VISITA_ENCERRADA: ReadonlyMap<string, CasoDaRevisao> = new Map([
  ['visita_encerrada_repetida', 'visita_repetida'],
  ['odometro_final_apos_encerrar', 'km_apos_encerrar'],
]);

function casoDaRevisao(revisao: LinhaDaRevisao): CasoDaRevisao {
  const encerrada = CASOS_DA_VISITA_ENCERRADA.get(detalheDaRevisao(revisao, 'caso') ?? '');
  if (
    revisao.motivo === 'invalido_no_servidor' &&
    detalheDaRevisao(revisao, 'motivo') === 'visita_incompleta' &&
    encerrada !== undefined
  ) {
    return encerrada;
  }
  if (revisao.motivo === 'vinculo_desativado') return 'vinculo';
  return revisao.motivo === 'conflito_versao' ? 'conflito' : 'generico';
}

const O_QUE_FAZER_NA_VISITA_ENCERRADA = 'Rejeite este lançamento: o encerramento registrado continua valendo.';

function avisoDaVisitaEncerrada(entrada: AvisoDaRevisao): string {
  const hora = entrada.horaDoCheckout === null ? '' : ` às ${entrada.horaDoCheckout}`;
  if (entrada.caso === 'km_apos_encerrar') {
    const km = entrada.kmFinal === null ? '' : ` com ${entrada.kmFinal} km`;
    return `A visita já foi encerrada${hora}${km}; este km final chegou depois e não foi aplicado. ${O_QUE_FAZER_NA_VISITA_ENCERRADA}`;
  }
  return `A visita já foi encerrada${hora}; este segundo encerramento não foi aplicado. ${O_QUE_FAZER_NA_VISITA_ENCERRADA}`;
}

type AvisoDaRevisao = {
  readonly caso: CasoDaRevisao;
  readonly horaDoCheckout: string | null;
  readonly kmFinal: string | null;
  readonly autor: string;
};

function avisoDaRevisao(entrada: AvisoDaRevisao): string | null {
  if (entrada.caso === 'visita_repetida' || entrada.caso === 'km_apos_encerrar') {
    return avisoDaVisitaEncerrada(entrada);
  }
  if (entrada.caso === 'vinculo') {
    return `O vínculo de ${entrada.autor} com esta fazenda foi desativado depois deste lançamento. Nada foi perdido: decida na revisão.`;
  }
  return entrada.caso === 'conflito'
    ? null
    : 'O servidor não aceitou este lançamento quando ele chegou. Nada foi perdido: corrija o que faltou e decida.';
}

export function ajusteDoEvento(evento: LinhaDoEvento): AjusteDaRevisaoDaTelaDeRotina | null {
  if (evento.tipo !== 'distribuicao' || typeof evento.payload !== 'object' || evento.payload === null) return null;
  const payload: Readonly<Record<string, unknown>> = { ...evento.payload };
  const sacos = payload['sacos'];
  return typeof sacos === 'number' ? { sacos, payload } : null;
}

function itemDaLinha(linhas: LidoDasRevisoes, revisao: LinhaDaRevisao): ItemDeRevisaoDaTelaDeRotina | undefined {
  const evento = linhas.eventos.find((linha) => linha.id === revisao.evento_id);
  if (evento === undefined) return undefined;
  const caso = casoDaRevisao(revisao);
  const conflito = caso === 'conflito';
  const encerrada = caso === 'visita_repetida' || caso === 'km_apos_encerrar';
  const checkoutEm = encerrada ? detalheDaRevisao(revisao, 'checkoutEm') : null;
  const horaDoCheckout = checkoutEm === null ? null : horaNoFuso(checkoutEm, linhas.fuso);
  const autor =
    caso === 'vinculo' ? autorDeclarado(revisao, evento, linhas.nomes) : nomeDe(linhas.nomes, evento.autor_id);
  const quando = `${diaCurto(diaNoFuso(evento.registrado_em, linhas.fuso))} ${horaNoFuso(evento.registrado_em, linhas.fuso)}`;
  return {
    id: evento.id,
    tipo: conflito ? 'conflito' : 'nao-registrada',
    rotulo: `${conflito ? 'Conflito' : 'Não registrada'} · ${nomeDoLancamento(evento.tipo)}`,
    titulo: `${resumoDoLancamento(evento.tipo, evento.payload)} · ${diaCurto(evento.dia_fato)}`,
    apoio: `${autor} · ${quando}`,
    comparacao: null,
    aviso: avisoDaRevisao({ caso, horaDoCheckout, kmFinal: kmFinalDaRevisao(revisao), autor }),
    acoesDoAviso: [],
    ajuste: ajusteDoEvento(evento),
  };
}

export function revisoesDaRotina(linhas: LidoDasRevisoes): DadosDasRevisoesDaTelaDeRotina {
  return {
    itens: linhas.revisoes
      .toSorted((a, b) => b.criado_em.localeCompare(a.criado_em))
      .flatMap((revisao) => {
        const item = itemDaLinha(linhas, revisao);
        return item === undefined ? [] : [item];
      }),
    resolvidasEm30Dias: linhas.resolvidasEm30Dias,
  };
}
