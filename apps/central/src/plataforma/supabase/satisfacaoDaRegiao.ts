import { resumirNps, trimestreDoDia } from '@central/dominio';
import type {
  RespostaDeSatisfacao,
  SatisfacaoDeExemplo,
  SatisfacaoDoConsultor,
} from '../../funcionalidades/gestao-regional/portas.ts';
import { consultoresAtivos } from './cargaDaRegiao.ts';
import {
  notasRapidasDaRegiao,
  SEM_NOTAS_RAPIDAS,
  type LinhasDasNotasRapidas,
  type NotasRapidasDaRegiao,
} from './notasRapidasDaRegiao.ts';
import {
  atribuicoesVigentes,
  clientesVisiveis,
  nomeDaRegiao,
  nomeDoUsuario,
  type LinhasDaRegiao,
} from './regiaoDaGestao.ts';

export type LinhaDaResposta = {
  readonly id: string;
  readonly cliente_id: string;
  readonly respondente_id: string;
  readonly nota: number;
  readonly comentario: string;
  readonly respondido_em: string;
  readonly trimestre: string;
};

const RESPOSTAS_RECENTES = 6;
const MINIMO_DE_RESPOSTAS_POR_CONSULTOR = 3;

export function rotuloDoTrimestre(hoje: string) {
  const [ano, trimestre] = trimestreDoDia(hoje).split('-T');
  return `${trimestre ?? ''}º trimestre ${ano ?? ''}`;
}

function responsavelDe(linhas: LinhasDaRegiao, clienteId: string) {
  return atribuicoesVigentes(linhas).find(
    ({ cliente_id, tipo, temporaria }) => cliente_id === clienteId && tipo === 'responsavel' && !temporaria,
  )?.consultor_id;
}

function diaCurto(instante: string) {
  return `${instante.slice(8, 10)}/${instante.slice(5, 7)}`;
}

function respostaDaTela(linhas: LinhasDaRegiao, resposta: LinhaDaResposta): RespostaDeSatisfacao {
  const cliente = linhas.clientes.find(({ id }) => id === resposta.cliente_id)?.nome ?? 'Cliente';
  const consultor = nomeDoUsuario(linhas, responsavelDe(linhas, resposta.cliente_id));
  return {
    id: resposta.id,
    nota: resposta.nota,
    escala: '0 a 10',
    titulo: `${cliente} · NPS do trimestre`,
    comentario: resposta.comentario === '' ? 'Sem comentário.' : resposta.comentario,
    origem: `Resposta de ${diaCurto(resposta.respondido_em)} · consultor ${consultor}`,
  };
}

type LidoDaSatisfacao = {
  readonly respostas: ReadonlyArray<LinhaDaResposta>;
  readonly notasRapidas: NotasRapidasDaRegiao;
};

function satisfacaoDoConsultor(
  linhas: LinhasDaRegiao,
  { respostas, notasRapidas }: LidoDaSatisfacao,
  id: string,
): SatisfacaoDoConsultor {
  const notas = respostas.filter(({ cliente_id }) => responsavelDe(linhas, cliente_id) === id).map(({ nota }) => nota);
  const poucas = notas.length < MINIMO_DE_RESPOSTAS_POR_CONSULTOR;
  return {
    nome: nomeDoUsuario(linhas, id),
    nps: poucas ? null : (resumirNps(notas)?.nps ?? null),
    visita: notasRapidas.visitaDoConsultor(id),
    observacao: poucas
      ? `${String(notas.length)} ${notas.length === 1 ? 'resposta' : 'respostas'}, poucas para mostrar`
      : `${String(notas.length)} respostas no trimestre`,
  };
}

export function satisfacaoDaRegiao(
  linhas: LinhasDaRegiao,
  todas: ReadonlyArray<LinhaDaResposta>,
  lidas: LinhasDasNotasRapidas = SEM_NOTAS_RAPIDAS,
): SatisfacaoDeExemplo {
  const respostas = todas.filter(({ trimestre }) => trimestre === trimestreDoDia(linhas.hoje));
  const notasRapidas = notasRapidasDaRegiao(linhas, lidas);
  const resumo = resumirNps(respostas.map(({ nota }) => nota));
  return {
    origem: 'banco',
    regiao: nomeDaRegiao(linhas),
    trimestre: rotuloDoTrimestre(linhas.hoje),
    nps: resumo?.nps ?? null,
    respondentes: new Set(respostas.map(({ respondente_id }) => respondente_id)).size,
    donos: clientesVisiveis(linhas).length,
    promotores: resumo?.promotores ?? 0,
    neutros: resumo?.neutros ?? 0,
    detratores: resumo?.detratores ?? 0,
    notaDasVisitas: notasRapidas.notaDasVisitas,
    notasDasVisitas: notasRapidas.notasDasVisitas,
    notaDasEntregas: notasRapidas.notaDasEntregas,
    notasDasEntregas: notasRapidas.notasDasEntregas,
    notasBaixas: notasRapidas.notasBaixas,
    respostas: todas
      .toSorted((a, b) => b.respondido_em.localeCompare(a.respondido_em))
      .slice(0, RESPOSTAS_RECENTES)
      .map((resposta) => respostaDaTela(linhas, resposta)),
    consultores: consultoresAtivos(linhas)
      .map((id) => satisfacaoDoConsultor(linhas, { respostas, notasRapidas }, id))
      .toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
  };
}
