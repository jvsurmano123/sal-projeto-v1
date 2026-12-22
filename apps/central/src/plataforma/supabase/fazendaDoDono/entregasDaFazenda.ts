import type { EntregaRecebida, TipoDeEntrega } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';
import { diaCurto, diaNoFuso } from './formatos.ts';

export type LinhaDaEntrega = {
  readonly id: string;
  readonly documento_versao_id: string;
  readonly arquivo_caminho: string;
  readonly entregue_por: string;
  readonly entregue_em: string;
  readonly comentario_consultor: string | null;
  readonly relatorio?: unknown;
};

export type LinhaDaVersao = {
  readonly id: string;
  readonly documento_id: string;
  readonly numero: number;
  readonly resumo_impacto: string | null;
};

export type LinhaDoDocumento = {
  readonly id: string;
  readonly tipo: string;
  readonly ano: number | null;
  readonly versao_publicada_id: string | null;
  readonly visita_id?: string | null;
};

export type LinhaDaLeitura = { readonly entrega_id: string; readonly lida_em: string };

export type Nome = { readonly usuarioId: string; readonly nome: string };

export type LinhasDasEntregas = {
  readonly fuso: string;
  readonly entregas: ReadonlyArray<LinhaDaEntrega>;
  readonly versoes: ReadonlyArray<LinhaDaVersao>;
  readonly documentos: ReadonlyArray<LinhaDoDocumento>;
  readonly leituras: ReadonlyArray<LinhaDaLeitura>;
  readonly nomes: ReadonlyArray<Nome>;
};

export const NOME_DO_DOCUMENTO: Readonly<Record<string, string>> = {
  projecao_rebanho: 'Projeção do rebanho',
  pan: 'PAN',
  plano_tatico: 'Plano tático',
  dieta_planejada: 'Dieta planejada',
  calendario_sanitario: 'Calendário sanitário',
  tratos: 'Plano de tratos',
  planejamento_alimentar: 'Planejamento alimentar',
  metas: 'Metas',
  fechamento_consumo: 'Fechamento de consumo',
  carga_suporte: 'Capacidade de suporte',
  relatorio_visita: 'Relatório de visita',
  retrospectiva: 'Retrospectiva',
  dossie_credito: 'Dossiê de crédito',
};

const TIPO_DA_ENTREGA: Readonly<Record<string, TipoDeEntrega>> = {
  fechamento_consumo: 'Fechamento',
  relatorio_visita: 'Relatório',
  retrospectiva: 'Retrospectiva',
};

export function nomeDoDocumento(documento: Pick<LinhaDoDocumento, 'tipo' | 'ano'>): string {
  const nome = NOME_DO_DOCUMENTO[documento.tipo] ?? 'Documento';
  return documento.ano === null ? nome : `${nome} ${String(documento.ano)}`;
}

export function nomeDe(nomes: ReadonlyArray<Nome>, usuarioId: string): string {
  return nomes.find((nome) => nome.usuarioId === usuarioId)?.nome ?? 'Equipe Máxima';
}

function entregaDaLinha(linhas: LinhasDasEntregas, entrega: LinhaDaEntrega): EntregaRecebida | undefined {
  const versao = linhas.versoes.find((linha) => linha.id === entrega.documento_versao_id);
  const documento = linhas.documentos.find((linha) => linha.id === versao?.documento_id);
  if (versao === undefined || documento === undefined) return undefined;
  const leitura = linhas.leituras.find((linha) => linha.entrega_id === entrega.id);
  const lidaEm = leitura === undefined ? null : diaCurto(diaNoFuso(leitura.lida_em, linhas.fuso));
  return {
    id: entrega.id,
    titulo: nomeDoDocumento(documento),
    tipo: TIPO_DA_ENTREGA[documento.tipo] ?? 'PAN',
    periodo: documento.ano === null ? 'sem período' : String(documento.ano),
    autora: nomeDe(linhas.nomes, entrega.entregue_por),
    detalhe: `v${String(versao.numero)} · entregue ${diaCurto(diaNoFuso(entrega.entregue_em, linhas.fuso))}`,
    versao: versao.numero,
    vigente: documento.versao_publicada_id === versao.id ? 'sim' : 'nao',
    nova: lidaEm === null ? 'sim' : 'nao',
    lidaEm,
    arquivo: entrega.arquivo_caminho,
    resumo: versao.resumo_impacto ?? nomeDoDocumento(documento),
    comentario: entrega.comentario_consultor ?? 'O consultor não deixou comentário.',
    numeros: [],
  };
}

export function entregasDaFazenda(linhas: LinhasDasEntregas): ReadonlyArray<EntregaRecebida> {
  return linhas.entregas
    .toSorted((a, b) => b.entregue_em.localeCompare(a.entregue_em))
    .map((entrega) => entregaDaLinha(linhas, entrega))
    .filter((entrega) => entrega !== undefined);
}
