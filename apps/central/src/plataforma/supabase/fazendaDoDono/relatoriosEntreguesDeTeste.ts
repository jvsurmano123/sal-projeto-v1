import type { RelatorioCongelado } from '@central/dominio';

export const RELATORIO_ENTREGUE: RelatorioCongelado = {
  dia: '2026-12-21',
  consultor: 'Ana Prado',
  resumo: 'O gado está bem. O mais urgente é a boia do Pasto 2.',
  combinamos: [
    { id: 'boia', titulo: 'Consertar a boia', responsavel: 'Marta Reis', prazo: '2026-12-24' },
    { id: 'cocho', titulo: 'Limpar o cocho', responsavel: 'João Lima', prazo: '2026-12-20' },
  ],
  marca: 'm1',
  marcaDaEdicao: 'e1',
};

export type EntregaDeTeste = {
  readonly id: string;
  readonly visitaId: string | null;
  readonly numero?: number;
  readonly entregueEm?: string;
  readonly colunas?: { readonly relatorio: unknown };
};

export function linhasDasEntregasDeTeste(entregas: ReadonlyArray<EntregaDeTeste>) {
  return {
    entrega: entregas.map(({ id, entregueEm, colunas }) => ({
      id,
      documento_versao_id: `versao-${id}`,
      arquivo_caminho: `f1/${id}.pdf`,
      entregue_por: 'consultora',
      entregue_em: entregueEm ?? '2026-12-21T22:20:00Z',
      comentario_consultor: null,
      ...colunas,
    })),
    documento_versao: entregas.map(({ id, visitaId, numero }) => ({
      id: `versao-${id}`,
      documento_id: `documento-${visitaId ?? id}`,
      numero: numero ?? 1,
      resumo_impacto: null,
    })),
    documento: entregas.map(({ id, visitaId }) => ({
      id: `documento-${visitaId ?? id}`,
      tipo: visitaId === null ? 'pan' : 'relatorio_visita',
      ano: 2026,
      versao_publicada_id: `versao-${id}`,
      visita_id: visitaId,
    })),
  };
}
