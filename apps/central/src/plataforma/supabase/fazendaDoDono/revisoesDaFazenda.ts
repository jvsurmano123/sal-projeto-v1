import type { RevisaoDeSincronizacao } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import { nomeDe, type Nome } from './entregasDaFazenda.ts';
import { diaCurto, diaNoFuso, horaNoFuso } from './formatos.ts';
import { nomeDoLancamento, resumoDoLancamento, textoDosAgregados } from './lancamentosDoCampo.ts';

export type LinhaDaRevisao = {
  readonly evento_id: string;
  readonly motivo: string;
  readonly detalhe: unknown;
  readonly criado_em: string;
};

export type LinhaDoEvento = {
  readonly id: string;
  readonly tipo: string;
  readonly dia_fato: string;
  readonly registrado_em: string;
  readonly autor_id: string;
  readonly payload: unknown;
};

export type LinhasDasRevisoes = {
  readonly fuso: string;
  readonly revisoes: ReadonlyArray<LinhaDaRevisao>;
  readonly eventos: ReadonlyArray<LinhaDoEvento>;
  readonly nomes: ReadonlyArray<Nome>;
};

function agregadosDo(detalhe: unknown): ReadonlyArray<string> {
  if (typeof detalhe !== 'object' || detalhe === null || !('agregados' in detalhe)) return [];
  const agregados: unknown = Reflect.get(detalhe, 'agregados');
  return Array.isArray(agregados) ? agregados.filter((item) => typeof item === 'string') : [];
}

function impactoDa(revisao: LinhaDaRevisao): string {
  if (revisao.motivo === 'conflito_versao') {
    return 'Se lançar este também, ele soma ao que já vale. Se ficar só com A, este lançamento é descartado e não muda rebanho nem estoque.';
  }
  return 'O servidor recusou este lançamento quando ele chegou. Se lançar, as regras são conferidas de novo e ele só entra se estiver certo agora.';
}

function revisaoDaLinha(linhas: LinhasDasRevisoes, revisao: LinhaDaRevisao): RevisaoDeSincronizacao | undefined {
  const evento = linhas.eventos.find((linha) => linha.id === revisao.evento_id);
  if (evento === undefined) return undefined;
  const autor = nomeDe(linhas.nomes, evento.autor_id);
  const registrado = `${diaCurto(diaNoFuso(evento.registrado_em, linhas.fuso))} ${horaNoFuso(evento.registrado_em, linhas.fuso)}`;
  const conflito = revisao.motivo === 'conflito_versao';
  return {
    id: evento.id,
    titulo: resumoDoLancamento(evento.tipo, evento.payload),
    quando: diaCurto(evento.dia_fato),
    detalhe: autor,
    tituloDaPrevia: `${nomeDoLancamento(evento.tipo)} do campo`,
    antesValor: conflito ? 'Outra pessoa mexeu em' : 'Recusado no servidor',
    antesLocal: conflito ? `${textoDosAgregados(agregadosDo(revisao.detalhe))} antes deste envio` : 'ao chegar',
    ladoA: { rotulo: 'A · O que já vale', valor: 'Lançamentos já aceitos', quando: 'continuam como estão' },
    ladoB: {
      rotulo: 'B · Lançamento do campo',
      valor: resumoDoLancamento(evento.tipo, evento.payload),
      quando: `${autor} · ${registrado}`,
    },
    impacto: impactoDa(revisao),
    opcoes: [
      { decisao: 'dois', destaque: 'Lançar este também:', texto: 'vale o que já estava e mais este lançamento.' },
      {
        decisao: 'A',
        destaque: 'Ficar só com A:',
        texto: 'este lançamento é descartado e fica registrado como rejeitado.',
      },
    ],
    quemTambemResolve: 'o consultor responsável',
  };
}

export function revisoesDaFazenda(linhas: LinhasDasRevisoes): ReadonlyArray<RevisaoDeSincronizacao> {
  return linhas.revisoes
    .toSorted((a, b) => b.criado_em.localeCompare(a.criado_em))
    .map((revisao) => revisaoDaLinha(linhas, revisao))
    .filter((revisao) => revisao !== undefined);
}
