import type { SaidaDoRelatorio } from '@central/contratos';
import {
  baixarPdfDoHistorico,
  exportarRelatorioDoHistorico,
} from '../../../plataforma/leitura/relatorioDoHistorico.ts';

export type ResultadoDaExportacao = 'gerado' | 'sem_dados' | 'periodo_invalido' | 'sem_permissao' | 'falhou';

export type PedidoDaTela = {
  readonly fazendaId: string;
  readonly saida: SaidaDoRelatorio;
  readonly inicio: string;
  readonly fim: string;
};

export async function exportarRelatorio(pedido: PedidoDaTela): Promise<ResultadoDaExportacao> {
  if (pedido.inicio > pedido.fim) return 'periodo_invalido';
  const gerado = await exportarRelatorioDoHistorico(pedido);
  if (!gerado.ok) return gerado.codigo === 'sem_permissao' ? 'sem_permissao' : 'falhou';
  if (gerado.valor.linhas === 0) return 'sem_dados';
  baixarPdfDoHistorico(gerado.valor);
  return 'gerado';
}
