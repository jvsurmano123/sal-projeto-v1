import type { PedidoDeRelatorio, SaidaDoRelatorio } from '@central/contratos';
import {
  baixarPdfDoHistorico,
  exportarRelatorioDoHistorico,
} from '../../../plataforma/leitura/relatorioDoHistorico.ts';

export type ResultadoDaExportacao = 'gerado' | 'sem_dados' | 'sem_permissao' | 'falhou';

export async function exportarRelatorio(
  fazendaId: string,
  saida: SaidaDoRelatorio,
  inicio: string,
  fim: string,
): Promise<ResultadoDaExportacao> {
  const pedido: PedidoDeRelatorio = { fazendaId, saida, inicio, fim };
  const gerado = await exportarRelatorioDoHistorico(pedido);
  if (!gerado.ok) return gerado.codigo === 'sem_permissao' ? 'sem_permissao' : 'falhou';
  if (gerado.valor.linhas === 0) return 'sem_dados';
  baixarPdfDoHistorico(gerado.valor);
  return 'gerado';
}
