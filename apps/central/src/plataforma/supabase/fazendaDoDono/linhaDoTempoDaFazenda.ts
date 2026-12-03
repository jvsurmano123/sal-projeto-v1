import type {
  CategoriaDaLinha,
  EventoDaLinhaDoTempo,
  TomDoEvento,
} from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import type { EntregaRecebida } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import { nomeDe, type Nome } from './entregasDaFazenda.ts';
import { diaComSemana, diaNoFuso, horaNoFuso } from './formatos.ts';
import { resumoDoLancamento } from './lancamentosDoCampo.ts';

export const TIPOS_NA_LINHA_DO_TEMPO: ReadonlyArray<string> = [
  'lote_criado',
  'compra',
  'venda',
  'abate',
  'transferencia',
  'transferencia_fazenda',
  'nascimento',
  'morte',
  'desmama',
  'mudanca_categoria',
  'pesagem',
  'estoque_entrada',
  'estoque_ajuste',
  'aplicacao_sanitaria',
  'vedacao',
  'chuva',
  'lote_encerrado',
];

const TOM_DO_LANCAMENTO: Readonly<Record<string, TomDoEvento>> = {
  morte: 'danger',
  abate: 'warning',
  venda: 'warning',
  chuva: 'chuva',
};

export type LinhasDaLinhaDoTempo = {
  readonly fuso: string;
  readonly nomes: ReadonlyArray<Nome>;
  readonly eventos: ReadonlyArray<{
    readonly id: string;
    readonly tipo: string;
    readonly registrado_em: string;
    readonly autor_id: string;
    readonly situacao: string;
    readonly payload: unknown;
  }>;
  readonly entregas: ReadonlyArray<EntregaRecebida & { readonly entregueEm: string }>;
  readonly acoes: ReadonlyArray<{
    readonly id: string;
    readonly titulo: string;
    readonly criado_em: string;
    readonly feita_em: string | null;
    readonly feita_por: string | null;
  }>;
  readonly visitas: ReadonlyArray<{
    readonly id: string;
    readonly objetivo: string;
    readonly consultor_id: string;
    readonly situacao: string;
    readonly checkout_em: string | null;
  }>;
  readonly alertas: ReadonlyArray<{
    readonly id: string;
    readonly titulo: string;
    readonly detalhe: string;
    readonly gravidade: string;
    readonly aberto_em: string;
  }>;
};

type Ocorrencia = {
  readonly id: string;
  readonly instante: string;
  readonly categoria: CategoriaDaLinha;
  readonly tom: TomDoEvento;
  readonly titulo: string;
  readonly detalhe: string;
  readonly emRevisao: string | null;
};

function doCampo(linhas: LinhasDaLinhaDoTempo): ReadonlyArray<Ocorrencia> {
  return linhas.eventos.map((evento) => ({
    id: `evento-${evento.id}`,
    instante: evento.registrado_em,
    categoria: 'rebanho',
    tom: TOM_DO_LANCAMENTO[evento.tipo] ?? 'ok',
    titulo: resumoDoLancamento(evento.tipo, evento.payload),
    detalhe: `lançado por ${nomeDe(linhas.nomes, evento.autor_id)}`,
    emRevisao: evento.situacao === 'em_revisao' ? 'conflito de sincronização' : null,
  }));
}

function daConsultoria(linhas: LinhasDaLinhaDoTempo): ReadonlyArray<Ocorrencia> {
  const entregas = linhas.entregas.map((entrega): Ocorrencia => ({
    id: `entrega-${entrega.id}`,
    instante: entrega.entregueEm,
    categoria: 'entrega',
    tom: 'entrega',
    titulo: `Entrega: ${entrega.titulo}`,
    detalhe: `${entrega.autora} · v${String(entrega.versao)}`,
    emRevisao: null,
  }));
  const visitas = linhas.visitas
    .filter((visita) => visita.situacao === 'concluida' && visita.checkout_em !== null)
    .map((visita): Ocorrencia => ({
      id: `visita-${visita.id}`,
      instante: visita.checkout_em ?? '',
      categoria: 'visita',
      tom: 'ok',
      titulo: `Visita: ${visita.objetivo}`,
      detalhe: nomeDe(linhas.nomes, visita.consultor_id),
      emRevisao: null,
    }));
  return [...entregas, ...visitas];
}

function doPlano(linhas: LinhasDaLinhaDoTempo): ReadonlyArray<Ocorrencia> {
  const criadas = linhas.acoes.map((acao): Ocorrencia => ({
    id: `acao-${acao.id}`,
    instante: acao.criado_em,
    categoria: 'acao',
    tom: 'warning',
    titulo: `Ação criada: ${acao.titulo}`,
    detalhe: 'plano de ação',
    emRevisao: null,
  }));
  const feitas = linhas.acoes.flatMap((acao): ReadonlyArray<Ocorrencia> => {
    if (acao.feita_em === null || acao.feita_por === null) return [];
    return [
      {
        id: `feita-${acao.id}`,
        instante: acao.feita_em,
        categoria: 'acao',
        tom: 'ok',
        titulo: `Ação feita: ${acao.titulo}`,
        detalhe: `por ${nomeDe(linhas.nomes, acao.feita_por)}`,
        emRevisao: null,
      },
    ];
  });
  const alertas = linhas.alertas.map((alerta): Ocorrencia => ({
    id: `alerta-${alerta.id}`,
    instante: alerta.aberto_em,
    categoria: 'alerta',
    tom: alerta.gravidade === 'critico' ? 'danger' : 'warning',
    titulo: alerta.titulo,
    detalhe: alerta.detalhe,
    emRevisao: null,
  }));
  return [...criadas, ...feitas, ...alertas];
}

export function linhaDoTempoDaFazenda(linhas: LinhasDaLinhaDoTempo): ReadonlyArray<EventoDaLinhaDoTempo> {
  return [...doCampo(linhas), ...daConsultoria(linhas), ...doPlano(linhas)]
    .toSorted((a, b) => Date.parse(b.instante) - Date.parse(a.instante))
    .map(({ instante, ...ocorrencia }) => ({
      ...ocorrencia,
      dia: diaComSemana(diaNoFuso(instante, linhas.fuso)),
      hora: horaNoFuso(instante, linhas.fuso),
    }));
}
