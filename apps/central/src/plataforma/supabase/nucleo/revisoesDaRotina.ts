import type { DadosDasRevisoesDaTelaDeRotina, ItemDeRevisaoDaTelaDeRotina } from '@central/aplicacao';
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

function autorDeclarado(revisao: LinhaDaRevisao, evento: LinhaDoEvento, nomes: readonly Nome[]): string {
  if (typeof revisao.detalhe !== 'object' || revisao.detalhe === null || !('autor_declarado' in revisao.detalhe)) {
    return nomeDe(nomes, evento.autor_id);
  }
  const declarado = Reflect.get(revisao.detalhe, 'autor_declarado');
  return typeof declarado === 'string' ? nomeDe(nomes, declarado) : nomeDe(nomes, evento.autor_id);
}

function itemDaLinha(linhas: LidoDasRevisoes, revisao: LinhaDaRevisao): ItemDeRevisaoDaTelaDeRotina | undefined {
  const evento = linhas.eventos.find((linha) => linha.id === revisao.evento_id);
  if (evento === undefined) return undefined;
  const conflito = revisao.motivo === 'conflito_versao';
  const vinculoDesativado = revisao.motivo === 'vinculo_desativado';
  const autor = nomeDe(linhas.nomes, evento.autor_id);
  const quando = `${diaCurto(diaNoFuso(evento.registrado_em, linhas.fuso))} ${horaNoFuso(evento.registrado_em, linhas.fuso)}`;
  return {
    id: evento.id,
    tipo: conflito ? 'conflito' : 'nao-registrada',
    rotulo: `${conflito ? 'Conflito' : 'Não registrada'} · ${nomeDoLancamento(evento.tipo)}`,
    titulo: `${resumoDoLancamento(evento.tipo, evento.payload)} · ${diaCurto(evento.dia_fato)}`,
    apoio: `${autor} · ${quando}`,
    comparacao: null,
    aviso: vinculoDesativado
      ? `O vínculo de ${autorDeclarado(revisao, evento, linhas.nomes)} com esta fazenda foi desativado depois deste lançamento. Nada foi perdido: decida na revisão.`
      : conflito
        ? null
        : 'O servidor não aceitou este lançamento quando ele chegou. Nada foi perdido: corrija o que faltou e decida.',
    acoesDoAviso: [],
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
